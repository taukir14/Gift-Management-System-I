import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import type {
  AuthUser,
  DashboardStats,
  GiftDistribution,
  GiftItem,
  GiftKit,
  KitItem,
  PaymentMethod,
  Prize,
  Recipient,
  RecipientScanResult,
  ScannedKitItem,
  UserRole,
} from '../types/fest';

export const BOOTSTRAP_ADMIN_EMAIL = '0802510405101047@baust.edu.bd';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function hydrateGiftItem(id: string, data: Record<string, unknown>): GiftItem {
  const total = Number(data.total_quantity ?? 0);
  const distributed = Number(data.distributed_quantity ?? 0);
  const remaining = Math.max(0, total - distributed);
  return {
    id,
    item_name: String(data.item_name ?? ''),
    variant: data.variant ? String(data.variant) : null,
    total_quantity: total,
    distributed_quantity: distributed,
    remaining_quantity: remaining,
    low_stock_alert: remaining < 10,
  };
}

// ---------------------------------------------------------------------------
// Firebase Auth & User Profile Sync
// ---------------------------------------------------------------------------

let pendingRegistrationName: string | null = null;

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Invalid email or password. Please try again or use Forgot Password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method).';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in window was closed before completing login.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed.';
  }
}

export async function signInWithGoogle(): Promise<FirebaseUser> {
  const result = await signInWithPopup(auth, googleAuthProvider);
  return result.user;
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<FirebaseUser> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function registerWithEmail(
  fullName: string,
  email: string,
  password: string,
): Promise<FirebaseUser> {
  const trimmedName = fullName.trim().slice(0, 150);
  pendingRegistrationName = trimmedName || null;
  try {
    const result = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      password,
    );
    if (trimmedName) {
      await updateProfile(result.user, { displayName: trimmedName });
    }
    try {
      await sendEmailVerification(result.user);
    } catch {
      // Verification email is best-effort and should not block registration
    }
    return result.user;
  } finally {
    pendingRegistrationName = null;
  }
}

export async function sendResetPasswordEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function syncUserProfile(
  fbUser: FirebaseUser,
): Promise<AuthUser> {
  const userRef = doc(db, 'users', fbUser.uid);
  const email = (fbUser.email ?? '').trim().toLowerCase();
  const displayName = (
    fbUser.displayName?.trim() ||
    pendingRegistrationName ||
    email.split('@')[0] ||
    'Fest Staff'
  ).slice(0, 150);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
  }

  const isVerifiedBootstrapAdmin =
    email === BOOTSTRAP_ADMIN_EMAIL && fbUser.emailVerified;

  if (!snap.exists()) {
    const defaultRole: UserRole = isVerifiedBootstrapAdmin
      ? 'ADMIN'
      : 'VOLUNTEER';
    try {
      await setDoc(userRef, {
        uid: fbUser.uid,
        email,
        full_name: displayName,
        role: defaultRole,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${fbUser.uid}`);
    }
    return {
      uid: fbUser.uid,
      email,
      full_name: displayName,
      role: defaultRole,
    };
  }

  const data = snap.data();
  const role: UserRole = isVerifiedBootstrapAdmin
    ? 'ADMIN'
    : data.role === 'ADMIN'
      ? 'ADMIN'
      : 'VOLUNTEER';

  return {
    uid: fbUser.uid,
    email: String(data.email ?? email),
    full_name: String(data.full_name ?? displayName),
    role,
  };
}

export function subscribeStaffUsers(
  onData: (users: AuthUser[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'users';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: AuthUser[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid ?? d.id),
          email: String(data.email ?? ''),
          full_name: String(data.full_name ?? ''),
          role: data.role === 'ADMIN' ? 'ADMIN' : 'VOLUNTEER',
        };
      });
      list.sort((a, b) => a.full_name.localeCompare(b.full_name));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    },
  );
}

export async function updateStaffRole(
  targetUid: string,
  role: UserRole,
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), { role });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateStaffProfile(
  targetUid: string,
  fullName: string,
): Promise<void> {
  const trimmed = fullName.trim().slice(0, 150);
  if (!trimmed) {
    throw new Error('Staff member name cannot be empty.');
  }
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), { full_name: trimmed });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeStaffUser(targetUid: string): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'users', targetUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Real-Time Firestore Subscriptions
// ---------------------------------------------------------------------------

export function subscribeGiftItems(
  onData: (items: GiftItem[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'gift_items';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items = snapshot.docs.map((d) => hydrateGiftItem(d.id, d.data()));
      items.sort((a, b) =>
        `${a.item_name} ${a.variant ?? ''}`.localeCompare(
          `${b.item_name} ${b.variant ?? ''}`,
        ),
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    },
  );
}

export function subscribeGiftKits(
  onData: (kits: Omit<GiftKit, 'items'>[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'gift_kits';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const kits = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          kit_name: String(data.kit_name ?? ''),
          target_role: data.target_role as 'PARTICIPANT' | 'JUDGE' | 'GUEST',
        };
      });
      kits.sort((a, b) => a.kit_name.localeCompare(b.kit_name));
      onData(kits);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    },
  );
}

export function subscribeKitItems(
  onData: (kitItems: KitItem[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'kit_items';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: KitItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          kit_id: String(data.kit_id ?? ''),
          gift_item_id: String(data.gift_item_id ?? ''),
          quantity_per_kit: Number(data.quantity_per_kit ?? 1),
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    },
  );
}

export function subscribeRecipients(
  onData: (recipients: Recipient[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'recipients';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: Recipient[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          qr_code_hash: String(data.qr_code_hash ?? ''),
          full_name: String(data.full_name ?? ''),
          role: data.role as Recipient['role'],
          segment_name: data.segment_name ? String(data.segment_name) : null,
          team_name: data.team_name ? String(data.team_name) : null,
          tshirt_size: (data.tshirt_size as Recipient['tshirt_size']) ?? 'NONE',
          phone: String(data.phone ?? ''),
        };
      });
      list.sort((a, b) => a.full_name.localeCompare(b.full_name));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    },
  );
}

export function subscribeDistributions(
  onData: (distributions: GiftDistribution[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'gift_distributions';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: GiftDistribution[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          recipient_id: String(data.recipient_id ?? ''),
          recipient_name: String(data.recipient_name ?? ''),
          gift_item_id: String(data.gift_item_id ?? ''),
          gift_item_name: String(data.gift_item_name ?? ''),
          gift_item_variant: data.gift_item_variant
            ? String(data.gift_item_variant)
            : null,
          distributed_by_uid: data.distributed_by_uid
            ? String(data.distributed_by_uid)
            : null,
          distributed_by_name: data.distributed_by_name
            ? String(data.distributed_by_name)
            : null,
          status: (data.status as GiftDistribution['status']) ?? 'DELIVERED',
          distributed_at: toIsoString(data.distributed_at),
        };
      });
      list.sort((a, b) => b.distributed_at.localeCompare(a.distributed_at));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    },
  );
}

export function subscribePrizes(
  onData: (prizes: Prize[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'prizes';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: Prize[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          segment_name: String(data.segment_name ?? ''),
          position: String(data.position ?? ''),
          prize_money: Number(data.prize_money ?? 0),
          crest_included: Boolean(data.crest_included ?? true),
          winner_team_or_name: String(data.winner_team_or_name ?? ''),
          received_by_recipient_id: data.received_by_recipient_id
            ? String(data.received_by_recipient_id)
            : null,
          received_by_name: data.received_by_name
            ? String(data.received_by_name)
            : null,
          payment_method: (data.payment_method as PaymentMethod) ?? 'CASH',
          transaction_or_receipt_no: data.transaction_or_receipt_no
            ? String(data.transaction_or_receipt_no)
            : null,
          is_handed_over: Boolean(data.is_handed_over ?? false),
          handed_over_by_uid: data.handed_over_by_uid
            ? String(data.handed_over_by_uid)
            : null,
          handed_over_by_name: data.handed_over_by_name
            ? String(data.handed_over_by_name)
            : null,
          handed_over_at: data.handed_over_at
            ? toIsoString(data.handed_over_at)
            : null,
        };
      });
      list.sort((a, b) =>
        `${a.segment_name} ${a.position}`.localeCompare(
          `${b.segment_name} ${b.position}`,
        ),
      );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    },
  );
}

// ---------------------------------------------------------------------------
// Initial Idempotent Seeding (runs once if Firestore gift_items is empty)
// ---------------------------------------------------------------------------

export async function seedInitialFestDataIfEmpty(
  adminUser: AuthUser,
): Promise<void> {
  if (adminUser.role !== 'ADMIN') return;

  const existing = await getDocs(query(collection(db, 'gift_items'), limit(1)));
  if (!existing.empty) return;

  // Batch 1: gift_items, gift_kits, recipients
  const batch1 = writeBatch(db);

  const seedItems = [
    { id: 'item_tshirt_s', item_name: 'Event T-Shirt', variant: 'S', total_quantity: 40, distributed_quantity: 28 },
    { id: 'item_tshirt_m', item_name: 'Event T-Shirt', variant: 'M', total_quantity: 85, distributed_quantity: 79 },
    { id: 'item_tshirt_l', item_name: 'Event T-Shirt', variant: 'L', total_quantity: 110, distributed_quantity: 92 },
    { id: 'item_tshirt_xl', item_name: 'Event T-Shirt', variant: 'XL', total_quantity: 45, distributed_quantity: 45 },
    { id: 'item_tshirt_xxl', item_name: 'Event T-Shirt', variant: 'XXL', total_quantity: 20, distributed_quantity: 14 },
    { id: 'item_notebook', item_name: 'BAUST Fest Notebook', variant: 'A5 Hardcover', total_quantity: 250, distributed_quantity: 182 },
    { id: 'item_pen', item_name: 'Metal Gel Pen', variant: 'Matte Black', total_quantity: 260, distributed_quantity: 185 },
    { id: 'item_lanyard', item_name: 'Participant ID Lanyard', variant: 'Teal Woven', total_quantity: 250, distributed_quantity: 188 },
    { id: 'item_judge_crest', item_name: 'Judge Crest', variant: 'Engraved Crystal', total_quantity: 24, distributed_quantity: 16 },
    { id: 'item_guest_box', item_name: 'Guest Gift Box', variant: 'Executive Edition', total_quantity: 30, distributed_quantity: 19 },
  ];

  for (const it of seedItems) {
    batch1.set(doc(db, 'gift_items', it.id), {
      item_name: it.item_name,
      variant: it.variant,
      total_quantity: it.total_quantity,
      distributed_quantity: it.distributed_quantity,
      updatedAt: serverTimestamp(),
    });
  }

  const seedKits = [
    { id: 'kit_participant', kit_name: 'Participant Welcome Kit', target_role: 'PARTICIPANT' },
    { id: 'kit_judge', kit_name: 'Judge Appreciation Kit', target_role: 'JUDGE' },
    { id: 'kit_guest', kit_name: 'Chief Guest Honor Kit', target_role: 'GUEST' },
  ];
  for (const k of seedKits) {
    batch1.set(doc(db, 'gift_kits', k.id), {
      kit_name: k.kit_name,
      target_role: k.target_role,
    });
  }

  const seedRecipients = [
    { id: 'rec_p001', qr_code_hash: 'BAUST-FEST-2026-P001-A9F2', full_name: 'Mahmudul Hasan Shawon', role: 'PARTICIPANT', segment_name: 'IUPC', team_name: 'BAUST_ByteBusters', tshirt_size: 'L', phone: '+8801711-402819' },
    { id: 'rec_p002', qr_code_hash: 'BAUST-FEST-2026-P002-K4D8', full_name: 'Farhana Yasmin', role: 'PARTICIPANT', segment_name: 'Hackathon', team_name: 'RUET_CloudForge', tshirt_size: 'XL', phone: '+8801819-773120' },
    { id: 'rec_p003', qr_code_hash: 'BAUST-FEST-2026-P003-M7C1', full_name: 'Tanvir Ahmed Chowdhury', role: 'PARTICIPANT', segment_name: 'IUPC', team_name: 'BUET_Recursive_Zero', tshirt_size: 'M', phone: '+8801912-884015' },
    { id: 'rec_j001', qr_code_hash: 'BAUST-FEST-2026-J001-R3E5', full_name: 'Prof. Dr. Kamrul Hasan', role: 'JUDGE', segment_name: 'IUPC Problem Setter', team_name: null, tshirt_size: 'NONE', phone: '+8801715-009211' },
    { id: 'rec_g001', qr_code_hash: 'BAUST-FEST-2026-G001-T8B4', full_name: 'Brig. Gen. M. A. Salam', role: 'GUEST', segment_name: 'Keynote & Inauguration', team_name: null, tshirt_size: 'L', phone: '+8801711-000842' },
    { id: 'rec_p004', qr_code_hash: 'BAUST-FEST-2026-P004-Z6N9', full_name: 'Nafisa Tabassum', role: 'PARTICIPANT', segment_name: 'UI/UX Designathon', team_name: 'Solo_DesignLab', tshirt_size: 'S', phone: '+8801684-219044' },
    { id: 'rec_p005', qr_code_hash: 'BAUST-FEST-2026-P005-W2P7', full_name: 'Sakib Al-Mamun', role: 'PARTICIPANT', segment_name: 'Project Showcasing', team_name: 'BAUST_RoboSapiens', tshirt_size: 'XXL', phone: '+8801755-630918' },
    { id: 'rec_g002', qr_code_hash: 'BAUST-FEST-2026-G002-F4M1', full_name: 'Dr. Tahmina Akter', role: 'GUEST', segment_name: 'Faculty / Teacher (Dept. of CSE)', team_name: null, tshirt_size: 'NONE', phone: '+8801712-558901' },
    { id: 'rec_j002', qr_code_hash: 'BAUST-FEST-2026-J002-H9L3', full_name: 'Engr. Tareq Mahmud', role: 'JUDGE', segment_name: 'National Hackathon Judge', team_name: null, tshirt_size: 'NONE', phone: '+8801811-442910' },
  ];
  for (const r of seedRecipients) {
    batch1.set(doc(db, 'recipients', r.id), {
      qr_code_hash: r.qr_code_hash,
      full_name: r.full_name,
      role: r.role,
      segment_name: r.segment_name,
      team_name: r.team_name,
      tshirt_size: r.tshirt_size,
      phone: r.phone,
    });
  }

  await batch1.commit();

  // Batch 2: kit_items, prizes, and initial distributions (after referenced docs exist)
  const batch2 = writeBatch(db);

  const seedKitItems = [
    { id: 'ki_p_tshirt', kit_id: 'kit_participant', gift_item_id: 'item_tshirt_l', quantity_per_kit: 1 },
    { id: 'ki_p_notebook', kit_id: 'kit_participant', gift_item_id: 'item_notebook', quantity_per_kit: 1 },
    { id: 'ki_p_pen', kit_id: 'kit_participant', gift_item_id: 'item_pen', quantity_per_kit: 1 },
    { id: 'ki_p_lanyard', kit_id: 'kit_participant', gift_item_id: 'item_lanyard', quantity_per_kit: 1 },
    { id: 'ki_j_crest', kit_id: 'kit_judge', gift_item_id: 'item_judge_crest', quantity_per_kit: 1 },
    { id: 'ki_j_notebook', kit_id: 'kit_judge', gift_item_id: 'item_notebook', quantity_per_kit: 1 },
    { id: 'ki_j_pen', kit_id: 'kit_judge', gift_item_id: 'item_pen', quantity_per_kit: 1 },
    { id: 'ki_g_box', kit_id: 'kit_guest', gift_item_id: 'item_guest_box', quantity_per_kit: 1 },
    { id: 'ki_g_tshirt', kit_id: 'kit_guest', gift_item_id: 'item_tshirt_l', quantity_per_kit: 1 },
  ];
  for (const ki of seedKitItems) {
    batch2.set(doc(db, 'kit_items', ki.id), {
      kit_id: ki.kit_id,
      gift_item_id: ki.gift_item_id,
      quantity_per_kit: ki.quantity_per_kit,
    });
  }

  const seedDistributions = [
    { recipient_id: 'rec_p003', recipient_name: 'Tanvir Ahmed Chowdhury', gift_item_id: 'item_tshirt_m', gift_item_name: 'Event T-Shirt', gift_item_variant: 'M', status: 'DELIVERED' },
    { recipient_id: 'rec_p003', recipient_name: 'Tanvir Ahmed Chowdhury', gift_item_id: 'item_notebook', gift_item_name: 'BAUST Fest Notebook', gift_item_variant: 'A5 Hardcover', status: 'DELIVERED' },
    { recipient_id: 'rec_p003', recipient_name: 'Tanvir Ahmed Chowdhury', gift_item_id: 'item_pen', gift_item_name: 'Metal Gel Pen', gift_item_variant: 'Matte Black', status: 'DELIVERED' },
    { recipient_id: 'rec_p003', recipient_name: 'Tanvir Ahmed Chowdhury', gift_item_id: 'item_lanyard', gift_item_name: 'Participant ID Lanyard', gift_item_variant: 'Teal Woven', status: 'DELIVERED' },
    { recipient_id: 'rec_p005', recipient_name: 'Sakib Al-Mamun', gift_item_id: 'item_notebook', gift_item_name: 'BAUST Fest Notebook', gift_item_variant: 'A5 Hardcover', status: 'DELIVERED' },
    { recipient_id: 'rec_p005', recipient_name: 'Sakib Al-Mamun', gift_item_id: 'item_pen', gift_item_name: 'Metal Gel Pen', gift_item_variant: 'Matte Black', status: 'DELIVERED' },
    { recipient_id: 'rec_p005', recipient_name: 'Sakib Al-Mamun', gift_item_id: 'item_tshirt_xxl', gift_item_name: 'Event T-Shirt', gift_item_variant: 'XXL', status: 'PENDING' },
  ];
  for (const d of seedDistributions) {
    batch2.set(
      doc(db, 'gift_distributions', `${d.recipient_id}_${d.gift_item_id}`),
      {
        recipient_id: d.recipient_id,
        recipient_name: d.recipient_name,
        gift_item_id: d.gift_item_id,
        gift_item_name: d.gift_item_name,
        gift_item_variant: d.gift_item_variant,
        distributed_by_uid: adminUser.uid,
        distributed_by_name: adminUser.full_name,
        status: d.status,
        distributed_at: serverTimestamp(),
      },
    );
  }

  const seedPrizes = [
    { id: 'prize_iupc_1', segment_name: 'IUPC (Inter-University Programming Contest)', position: 'Champion', prize_money: 50000, crest_included: true, winner_team_or_name: 'BUET_Recursive_Zero', received_by_recipient_id: null, received_by_name: null, payment_method: 'BANK_TRANSFER', transaction_or_receipt_no: null, is_handed_over: false, handed_over_by_uid: null, handed_over_by_name: null, handed_over_at: null },
    { id: 'prize_iupc_2', segment_name: 'IUPC (Inter-University Programming Contest)', position: '1st Runner Up', prize_money: 30000, crest_included: true, winner_team_or_name: 'BAUST_ByteBusters', received_by_recipient_id: 'rec_p001', received_by_name: 'Mahmudul Hasan Shawon', payment_method: 'BANK_TRANSFER', transaction_or_receipt_no: 'DBBL-2026-88412', is_handed_over: true, handed_over_by_uid: adminUser.uid, handed_over_by_name: adminUser.full_name, handed_over_at: serverTimestamp() },
    { id: 'prize_hack_1', segment_name: 'National Hackathon', position: 'Champion', prize_money: 40000, crest_included: true, winner_team_or_name: 'RUET_CloudForge', received_by_recipient_id: null, received_by_name: null, payment_method: 'CHEQUE', transaction_or_receipt_no: null, is_handed_over: false, handed_over_by_uid: null, handed_over_by_name: null, handed_over_at: null },
    { id: 'prize_hack_2', segment_name: 'National Hackathon', position: '1st Runner Up', prize_money: 25000, crest_included: true, winner_team_or_name: 'KUET_NeuralNet', received_by_recipient_id: null, received_by_name: null, payment_method: 'CASH', transaction_or_receipt_no: null, is_handed_over: false, handed_over_by_uid: null, handed_over_by_name: null, handed_over_at: null },
    { id: 'prize_proj_1', segment_name: 'Project Showcasing', position: 'Champion', prize_money: 25000, crest_included: true, winner_team_or_name: 'BAUST_RoboSapiens', received_by_recipient_id: 'rec_p005', received_by_name: 'Sakib Al-Mamun', payment_method: 'BKASH', transaction_or_receipt_no: 'BKX-90418273', is_handed_over: true, handed_over_by_uid: adminUser.uid, handed_over_by_name: adminUser.full_name, handed_over_at: serverTimestamp() },
    { id: 'prize_uiux_1', segment_name: 'UI/UX Designathon', position: 'Champion', prize_money: 15000, crest_included: true, winner_team_or_name: 'Nafisa Tabassum', received_by_recipient_id: null, received_by_name: null, payment_method: 'CASH', transaction_or_receipt_no: null, is_handed_over: false, handed_over_by_uid: null, handed_over_by_name: null, handed_over_at: null },
  ];
  for (const p of seedPrizes) {
    batch2.set(doc(db, 'prizes', p.id), {
      segment_name: p.segment_name,
      position: p.position,
      prize_money: p.prize_money,
      crest_included: p.crest_included,
      winner_team_or_name: p.winner_team_or_name,
      received_by_recipient_id: p.received_by_recipient_id,
      received_by_name: p.received_by_name,
      payment_method: p.payment_method,
      transaction_or_receipt_no: p.transaction_or_receipt_no,
      is_handed_over: p.is_handed_over,
      handed_over_by_uid: p.handed_over_by_uid,
      handed_over_by_name: p.handed_over_by_name,
      handed_over_at: p.handed_over_at,
    });
  }

  await batch2.commit();
}

// ---------------------------------------------------------------------------
// Kit Resolution, QR Lookup & Live Dashboard Analytics
// ---------------------------------------------------------------------------

export function resolveRecipientKit(
  recipient: Recipient,
  kits: GiftKit[],
  giftItems: GiftItem[],
  distributions: GiftDistribution[],
): RecipientScanResult {
  const kit = kits.find((k) => k.target_role === recipient.role) ?? null;
  const recDist = distributions.filter((d) => d.recipient_id === recipient.id);

  const resolvedItems: ScannedKitItem[] = [];
  if (kit) {
    for (const ki of kit.items) {
      const baseItem = giftItems.find((g) => g.id === ki.gift_item_id);
      if (!baseItem) continue;

      let resolvedItem = baseItem;
      const isTshirt =
        baseItem.item_name.toLowerCase().includes('t-shirt') ||
        baseItem.item_name.toLowerCase().includes('tshirt');

      if (isTshirt) {
        if (recipient.tshirt_size === 'NONE') {
          continue;
        }
        const matched = giftItems.find(
          (g) =>
            g.item_name.toLowerCase() === baseItem.item_name.toLowerCase() &&
            (g.variant ?? '').toUpperCase() ===
              recipient.tshirt_size.toUpperCase(),
        );
        if (matched) {
          resolvedItem = matched;
        }
      }

      const existing = recDist.find((d) => d.gift_item_id === resolvedItem.id);
      resolvedItems.push({
        gift_item_id: resolvedItem.id,
        item_name: resolvedItem.item_name,
        variant: resolvedItem.variant,
        quantity_per_kit: ki.quantity_per_kit,
        remaining_quantity: resolvedItem.remaining_quantity,
        low_stock_alert: resolvedItem.low_stock_alert,
        distribution_status: existing ? existing.status : 'NOT_DISTRIBUTED',
        distributed_at: existing ? existing.distributed_at : null,
        distributed_by: existing ? existing.distributed_by_name : null,
      });
    }
  }

  const allDelivered =
    resolvedItems.length > 0 &&
    resolvedItems.every((i) => i.distribution_status === 'DELIVERED');

  return {
    recipient,
    assigned_kit: kit
      ? { id: kit.id, kit_name: kit.kit_name, target_role: kit.target_role }
      : null,
    items: resolvedItems,
    all_delivered: allDelivered,
  };
}

export async function lookupParticipantByQrHash(
  qrHash: string,
): Promise<Recipient> {
  const path = 'recipients';
  try {
    const q = query(
      collection(db, path),
      where('qr_code_hash', '==', qrHash.trim()),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      throw new Error('Invalid or unrecognized QR code hash.');
    }
    const d = snap.docs[0];
    const data = d.data();
    const rec: Recipient = {
      id: d.id,
      qr_code_hash: String(data.qr_code_hash ?? ''),
      full_name: String(data.full_name ?? ''),
      role: data.role as Recipient['role'],
      segment_name: data.segment_name ? String(data.segment_name) : null,
      team_name: data.team_name ? String(data.team_name) : null,
      tshirt_size: (data.tshirt_size as Recipient['tshirt_size']) ?? 'NONE',
      phone: String(data.phone ?? ''),
    };
    if (rec.role !== 'PARTICIPANT') {
      throw new Error(
        `QR Pass scanning is reserved for Participants only. "${rec.full_name}" (${rec.role}) should be served via the Teacher & Judge Gift Desk.`,
      );
    }
    return rec;
  } catch (err) {
    if (err instanceof Error && !err.message.includes('permission')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function computeDashboardStats(
  items: GiftItem[],
  distributions: GiftDistribution[],
  prizes: Prize[],
  recipients: Recipient[],
): DashboardStats {
  const total_stock = items.reduce((acc, i) => acc + i.total_quantity, 0);
  const total_distributed = items.reduce(
    (acc, i) => acc + i.distributed_quantity,
    0,
  );
  const low_stock_items = items.filter((i) => i.low_stock_alert);

  const tshirt_size_stock = items
    .filter((i) => i.item_name.toLowerCase().includes('t-shirt'))
    .map((i) => ({
      id: i.id,
      variant: i.variant ?? 'N/A',
      total_quantity: i.total_quantity,
      distributed_quantity: i.distributed_quantity,
      remaining_quantity: i.remaining_quantity,
      low_stock_alert: i.low_stock_alert,
    }));

  const leaderboardMap = new Map<
    string,
    { uid: string; name: string; count: number }
  >();
  for (const d of distributions) {
    if (d.status !== 'DELIVERED' || !d.distributed_by_uid) continue;
    const entry = leaderboardMap.get(d.distributed_by_uid) ?? {
      uid: d.distributed_by_uid,
      name: d.distributed_by_name ?? d.distributed_by_uid,
      count: 0,
    };
    entry.count += 1;
    leaderboardMap.set(d.distributed_by_uid, entry);
  }

  const volunteer_leaderboard = Array.from(leaderboardMap.values())
    .sort((a, b) => b.count - a.count)
    .map((entry) => ({
      uid: entry.uid,
      name: entry.name,
      delivered_count: entry.count,
    }));

  const handed_over_count = prizes.filter((p) => p.is_handed_over).length;
  const total_prize_money = prizes.reduce((sum, p) => sum + p.prize_money, 0);

  return {
    inventory: {
      total_stock,
      total_distributed,
      total_remaining: Math.max(0, total_stock - total_distributed),
      low_stock_count: low_stock_items.length,
      low_stock_items,
    },
    tshirt_size_stock,
    prizes: {
      total_prizes: prizes.length,
      handed_over_count,
      pending_count: prizes.length - handed_over_count,
      total_prize_money: total_prize_money.toFixed(2),
    },
    volunteer_leaderboard,
    recipients_count: recipients.length,
    pending_distributions_count: distributions.filter(
      (d) => d.status === 'PENDING',
    ).length,
  };
}

// ---------------------------------------------------------------------------
// Mutations & Atomic Firestore Transactions
// ---------------------------------------------------------------------------

export async function createGiftItem(payload: {
  item_name: string;
  variant: string | null;
  total_quantity: number;
}): Promise<string> {
  const path = 'gift_items';
  const id = `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, path, id), {
      item_name: payload.item_name.trim(),
      variant: payload.variant ? payload.variant.trim() : null,
      total_quantity: Math.max(0, Math.floor(payload.total_quantity)),
      distributed_quantity: 0,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${path}/${id}`);
  }
}

export async function updateGiftItemStock(
  itemId: string,
  total_quantity: number,
  distributed_quantity: number,
): Promise<void> {
  if (total_quantity < distributed_quantity) {
    throw new Error(
      `Total quantity (${total_quantity}) cannot be less than distributed quantity (${distributed_quantity}).`,
    );
  }
  const path = `gift_items/${itemId}`;
  try {
    await updateDoc(doc(db, 'gift_items', itemId), {
      total_quantity: Math.floor(total_quantity),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteGiftItem(
  itemId: string,
  distributions: GiftDistribution[],
): Promise<void> {
  if (distributions.some((d) => d.gift_item_id === itemId)) {
    throw new Error(
      'Cannot delete a GiftItem that already has distribution records.',
    );
  }
  const path = `gift_items/${itemId}`;
  try {
    await deleteDoc(doc(db, 'gift_items', itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addKitItem(payload: {
  kit_id: string;
  gift_item_id: string;
  quantity_per_kit: number;
  existingKitItems: KitItem[];
}): Promise<void> {
  if (
    payload.existingKitItems.some(
      (ki) =>
        ki.kit_id === payload.kit_id &&
        ki.gift_item_id === payload.gift_item_id,
    )
  ) {
    throw new Error('GiftItem is already included in this kit.');
  }
  const id = `ki_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `kit_items/${id}`;
  try {
    await setDoc(doc(db, 'kit_items', id), {
      kit_id: payload.kit_id,
      gift_item_id: payload.gift_item_id,
      quantity_per_kit: Math.max(1, Math.floor(payload.quantity_per_kit)),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeKitItem(kitItemId: string): Promise<void> {
  const path = `kit_items/${kitItemId}`;
  try {
    await deleteDoc(doc(db, 'kit_items', kitItemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createRecipient(payload: {
  full_name: string;
  role: Recipient['role'];
  segment_name: string | null;
  team_name: string | null;
  tshirt_size: Recipient['tshirt_size'];
  phone: string;
}): Promise<{ id: string; qr_code_hash: string }> {
  const id = `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const hashSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const qr_code_hash = `BAUST-FEST-2026-${payload.role[0]}${Date.now().toString().slice(-3)}-${hashSuffix}`;
  const path = `recipients/${id}`;
  try {
    await setDoc(doc(db, 'recipients', id), {
      qr_code_hash,
      full_name: payload.full_name.trim(),
      role: payload.role,
      segment_name: payload.segment_name ? payload.segment_name.trim() : null,
      team_name: payload.team_name ? payload.team_name.trim() : null,
      tshirt_size: payload.tshirt_size,
      phone: payload.phone.trim(),
    });
    return { id, qr_code_hash };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function submitHandoverAtomic(payload: {
  recipient: Recipient;
  delivered_item_ids: string[];
  pending_item_ids: string[];
  kitItems: KitItem[];
  kits: GiftKit[];
  currentUser: AuthUser;
}): Promise<void> {
  const {
    recipient,
    delivered_item_ids,
    pending_item_ids,
    kitItems,
    kits,
    currentUser,
  } = payload;

  const uniqueDelivered = Array.from(new Set(delivered_item_ids));
  const uniquePending = Array.from(new Set(pending_item_ids));

  if (!uniqueDelivered.length && !uniquePending.length) {
    throw new Error('Select at least one item to Deliver or mark Pending.');
  }

  const kit = kits.find((k) => k.target_role === recipient.role);
  const qtyMap = new Map<string, number>();
  if (kit) {
    for (const ki of kitItems.filter((x) => x.kit_id === kit.id)) {
      qtyMap.set(ki.gift_item_id, ki.quantity_per_kit);
    }
  }

  const allItemIds = Array.from(new Set([...uniqueDelivered, ...uniquePending]));

  try {
    await runTransaction(db, async (tx) => {
      // Phase 1: Perform ALL Firestore reads before writes
      const itemSnaps = new Map<string, { data: Record<string, unknown> }>();
      const distSnaps = new Map<
        string,
        { exists: boolean; data?: Record<string, unknown> }
      >();

      for (const itemId of allItemIds) {
        const itemSnap = await tx.get(doc(db, 'gift_items', itemId));
        if (!itemSnap.exists()) {
          throw new Error(`GiftItem "${itemId}" not found.`);
        }
        itemSnaps.set(itemId, { data: itemSnap.data() });

        const distSnap = await tx.get(
          doc(db, 'gift_distributions', `${recipient.id}_${itemId}`),
        );
        distSnaps.set(itemId, {
          exists: distSnap.exists(),
          data: distSnap.exists() ? distSnap.data() : undefined,
        });
      }

      // Phase 2: Validate stock & duplicate constraints
      for (const itemId of uniqueDelivered) {
        const itemData = itemSnaps.get(itemId)!.data;
        const distInfo = distSnaps.get(itemId)!;
        const itemName = String(itemData.item_name ?? '');
        const variant = itemData.variant ? String(itemData.variant) : null;

        if (distInfo.exists && distInfo.data?.status === 'DELIVERED') {
          throw new Error(
            `Duplicate delivery blocked: "${itemName}${variant ? ` (${variant})` : ''}" was already delivered to ${recipient.full_name}.`,
          );
        }

        const total = Number(itemData.total_quantity ?? 0);
        const distributed = Number(itemData.distributed_quantity ?? 0);
        const remaining = Math.max(0, total - distributed);
        const requiredQty = qtyMap.get(itemId) ?? 1;

        if (remaining < requiredQty) {
          throw new Error(
            `Insufficient stock for "${itemName}${variant ? ` (${variant})` : ''}". Remaining: ${remaining}, Required: ${requiredQty}.`,
          );
        }
      }

      // Phase 3: Atomic writes
      for (const itemId of uniqueDelivered) {
        const itemData = itemSnaps.get(itemId)!.data;
        const distInfo = distSnaps.get(itemId)!;
        const requiredQty = qtyMap.get(itemId) ?? 1;
        const currentDist = Number(itemData.distributed_quantity ?? 0);

        tx.update(doc(db, 'gift_items', itemId), {
          distributed_quantity: currentDist + requiredQty,
          updatedAt: serverTimestamp(),
        });

        const distRef = doc(
          db,
          'gift_distributions',
          `${recipient.id}_${itemId}`,
        );
        const basePayload = {
          recipient_id: recipient.id,
          recipient_name: recipient.full_name,
          gift_item_id: itemId,
          gift_item_name: String(itemData.item_name ?? ''),
          gift_item_variant: itemData.variant ? String(itemData.variant) : null,
          distributed_by_uid: currentUser.uid,
          distributed_by_name: currentUser.full_name,
          status: 'DELIVERED',
          distributed_at: serverTimestamp(),
        };

        if (distInfo.exists) {
          tx.update(distRef, basePayload);
        } else {
          tx.set(distRef, basePayload);
        }
      }

      for (const itemId of uniquePending) {
        const itemData = itemSnaps.get(itemId)!.data;
        const distInfo = distSnaps.get(itemId)!;
        if (distInfo.exists) continue;

        tx.set(doc(db, 'gift_distributions', `${recipient.id}_${itemId}`), {
          recipient_id: recipient.id,
          recipient_name: recipient.full_name,
          gift_item_id: itemId,
          gift_item_name: String(itemData.item_name ?? ''),
          gift_item_variant: itemData.variant ? String(itemData.variant) : null,
          distributed_by_uid: currentUser.uid,
          distributed_by_name: currentUser.full_name,
          status: 'PENDING',
          distributed_at: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Duplicate delivery') ||
        err.message.includes('Insufficient stock') ||
        err.message.includes('not found'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'gift_distributions');
  }
}

export async function handoverPrizeAtomic(payload: {
  prizeId: string;
  received_by_recipient_id: string | null;
  received_by_name: string | null;
  payment_method: PaymentMethod;
  transaction_or_receipt_no: string | null;
  currentUser: AuthUser;
}): Promise<void> {
  const {
    prizeId,
    received_by_recipient_id,
    received_by_name,
    payment_method,
    transaction_or_receipt_no,
    currentUser,
  } = payload;

  if (
    ['BANK_TRANSFER', 'BKASH', 'CHEQUE'].includes(payment_method) &&
    !(transaction_or_receipt_no ?? '').trim()
  ) {
    throw new Error(
      `Transaction or receipt reference is required for ${payment_method}.`,
    );
  }

  const prizeRef = doc(db, 'prizes', prizeId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(prizeRef);
      if (!snap.exists()) {
        throw new Error('Prize record not found.');
      }
      const data = snap.data();
      if (data.is_handed_over) {
        throw new Error(
          `Prize "${data.segment_name} - ${data.position}" was already handed over.`,
        );
      }

      tx.update(prizeRef, {
        received_by_recipient_id,
        received_by_name,
        payment_method,
        transaction_or_receipt_no: transaction_or_receipt_no
          ? transaction_or_receipt_no.trim()
          : null,
        is_handed_over: true,
        handed_over_by_uid: currentUser.uid,
        handed_over_by_name: currentUser.full_name,
        handed_over_at: serverTimestamp(),
      });
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('already handed over') ||
        err.message.includes('not found'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `prizes/${prizeId}`);
  }
}
