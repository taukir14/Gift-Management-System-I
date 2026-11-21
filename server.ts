import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

import type {
  AuthUser,
  DeliverableFile,
  DistributionStatus,
  GiftDistribution,
  GiftItem,
  GiftKit,
  KitItem,
  PaymentMethod,
  Prize,
  Recipient,
} from './src/types/fest.js';

const PORT = 3000;
const JWT_SECRET =
  process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
}

// ---------------------------------------------------------------------------
// Seeded Relational Store (PostgreSQL / Django ORM Mirror)
// ---------------------------------------------------------------------------

interface UserRecord extends AuthUser {
  passwordHash: string;
}

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

const users: UserRecord[] = [
  {
    id: 1,
    username: 'admin_baust',
    full_name: 'Dr. Rafiqul Islam (Convener)',
    role: 'ADMIN',
    passwordHash: hashPassword('fest2026admin'),
  },
  {
    id: 2,
    username: 'volunteer_tariq',
    full_name: 'Tariqul Hasan (CSE-16)',
    role: 'VOLUNTEER',
    passwordHash: hashPassword('volunteer2026'),
  },
  {
    id: 3,
    username: 'volunteer_sadia',
    full_name: 'Sadia Afrin (CSE-17)',
    role: 'VOLUNTEER',
    passwordHash: hashPassword('volunteer2026'),
  },
];

let nextItemId = 11;
const giftItems: GiftItem[] = [
  {
    id: 1,
    item_name: 'Event T-Shirt',
    variant: 'S',
    total_quantity: 40,
    distributed_quantity: 28,
    remaining_quantity: 12,
    low_stock_alert: false,
  },
  {
    id: 2,
    item_name: 'Event T-Shirt',
    variant: 'M',
    total_quantity: 85,
    distributed_quantity: 79,
    remaining_quantity: 6,
    low_stock_alert: true,
  },
  {
    id: 3,
    item_name: 'Event T-Shirt',
    variant: 'L',
    total_quantity: 110,
    distributed_quantity: 92,
    remaining_quantity: 18,
    low_stock_alert: false,
  },
  {
    id: 4,
    item_name: 'Event T-Shirt',
    variant: 'XL',
    total_quantity: 45,
    distributed_quantity: 45,
    remaining_quantity: 0,
    low_stock_alert: true,
  },
  {
    id: 5,
    item_name: 'Event T-Shirt',
    variant: 'XXL',
    total_quantity: 20,
    distributed_quantity: 14,
    remaining_quantity: 6,
    low_stock_alert: true,
  },
  {
    id: 6,
    item_name: 'BAUST Fest Notebook',
    variant: 'A5 Hardcover',
    total_quantity: 250,
    distributed_quantity: 182,
    remaining_quantity: 68,
    low_stock_alert: false,
  },
  {
    id: 7,
    item_name: 'Metal Gel Pen',
    variant: 'Matte Black',
    total_quantity: 260,
    distributed_quantity: 185,
    remaining_quantity: 75,
    low_stock_alert: false,
  },
  {
    id: 8,
    item_name: 'Participant ID Lanyard',
    variant: 'Teal Woven',
    total_quantity: 250,
    distributed_quantity: 188,
    remaining_quantity: 62,
    low_stock_alert: false,
  },
  {
    id: 9,
    item_name: 'Judge Crest',
    variant: 'Engraved Crystal',
    total_quantity: 24,
    distributed_quantity: 16,
    remaining_quantity: 8,
    low_stock_alert: true,
  },
  {
    id: 10,
    item_name: 'Guest Gift Box',
    variant: 'Executive Edition',
    total_quantity: 30,
    distributed_quantity: 19,
    remaining_quantity: 11,
    low_stock_alert: false,
  },
];

let nextKitId = 4;
const giftKits: Omit<GiftKit, 'items'>[] = [
  { id: 1, kit_name: 'Participant Welcome Kit', target_role: 'PARTICIPANT' },
  { id: 2, kit_name: 'Judge Appreciation Kit', target_role: 'JUDGE' },
  { id: 3, kit_name: 'Chief Guest Honor Kit', target_role: 'GUEST' },
];

let nextKitItemId = 10;
const kitItems: Omit<KitItem, 'gift_item_detail'>[] = [
  { id: 1, kit: 1, gift_item: 3, quantity_per_kit: 1 }, // Event T-Shirt (auto-matched by size)
  { id: 2, kit: 1, gift_item: 6, quantity_per_kit: 1 }, // Notebook
  { id: 3, kit: 1, gift_item: 7, quantity_per_kit: 1 }, // Metal Gel Pen
  { id: 4, kit: 1, gift_item: 8, quantity_per_kit: 1 }, // Lanyard
  { id: 5, kit: 2, gift_item: 9, quantity_per_kit: 1 }, // Judge Crest
  { id: 6, kit: 2, gift_item: 6, quantity_per_kit: 1 }, // Notebook
  { id: 7, kit: 2, gift_item: 7, quantity_per_kit: 1 }, // Metal Gel Pen
  { id: 8, kit: 3, gift_item: 10, quantity_per_kit: 1 }, // Guest Gift Box
  { id: 9, kit: 3, gift_item: 3, quantity_per_kit: 1 }, // Event T-Shirt
];

let nextRecipientId = 8;
const recipients: Recipient[] = [
  {
    id: 1,
    qr_code_hash: 'BAUST-FEST-2026-P001-A9F2',
    full_name: 'Mahmudul Hasan Shawon',
    role: 'PARTICIPANT',
    segment_name: 'IUPC',
    team_name: 'BAUST_ByteBusters',
    tshirt_size: 'L',
    phone: '+8801711-402819',
  },
  {
    id: 2,
    qr_code_hash: 'BAUST-FEST-2026-P002-K4D8',
    full_name: 'Farhana Yasmin',
    role: 'PARTICIPANT',
    segment_name: 'Hackathon',
    team_name: 'RUET_CloudForge',
    tshirt_size: 'XL',
    phone: '+8801819-773120',
  },
  {
    id: 3,
    qr_code_hash: 'BAUST-FEST-2026-P003-M7C1',
    full_name: 'Tanvir Ahmed Chowdhury',
    role: 'PARTICIPANT',
    segment_name: 'IUPC',
    team_name: 'BUET_Recursive_Zero',
    tshirt_size: 'M',
    phone: '+8801912-884015',
  },
  {
    id: 4,
    qr_code_hash: 'BAUST-FEST-2026-J001-R3E5',
    full_name: 'Prof. Dr. Kamrul Hasan',
    role: 'JUDGE',
    segment_name: 'IUPC Problem Setter',
    team_name: null,
    tshirt_size: 'NONE',
    phone: '+8801715-009211',
  },
  {
    id: 5,
    qr_code_hash: 'BAUST-FEST-2026-G001-T8B4',
    full_name: 'Brig. Gen. M. A. Salam',
    role: 'GUEST',
    segment_name: 'Keynote & Inauguration',
    team_name: null,
    tshirt_size: 'L',
    phone: '+8801711-000842',
  },
  {
    id: 6,
    qr_code_hash: 'BAUST-FEST-2026-P004-Z6N9',
    full_name: 'Nafisa Tabassum',
    role: 'PARTICIPANT',
    segment_name: 'UI/UX Designathon',
    team_name: 'Solo_DesignLab',
    tshirt_size: 'S',
    phone: '+8801684-219044',
  },
  {
    id: 7,
    qr_code_hash: 'BAUST-FEST-2026-P005-W2P7',
    full_name: 'Sakib Al-Mamun',
    role: 'PARTICIPANT',
    segment_name: 'Project Showcasing',
    team_name: 'BAUST_RoboSapiens',
    tshirt_size: 'XXL',
    phone: '+8801755-630918',
  },
];

let nextDistributionId = 8;
interface DistributionRecord {
  id: number;
  recipient_id: number;
  gift_item_id: number;
  distributed_by_id: number | null;
  status: DistributionStatus;
  distributed_at: string;
}

const distributions: DistributionRecord[] = [
  // Recipient 3 (Tanvir) has already received his full Participant Welcome Kit (tests duplicate block!)
  {
    id: 1,
    recipient_id: 3,
    gift_item_id: 2, // T-Shirt M
    distributed_by_id: 2,
    status: 'DELIVERED',
    distributed_at: '2026-11-20T09:15:00Z',
  },
  {
    id: 2,
    recipient_id: 3,
    gift_item_id: 6,
    distributed_by_id: 2,
    status: 'DELIVERED',
    distributed_at: '2026-11-20T09:15:00Z',
  },
  {
    id: 3,
    recipient_id: 3,
    gift_item_id: 7,
    distributed_by_id: 2,
    status: 'DELIVERED',
    distributed_at: '2026-11-20T09:15:00Z',
  },
  {
    id: 4,
    recipient_id: 3,
    gift_item_id: 8,
    distributed_by_id: 2,
    status: 'DELIVERED',
    distributed_at: '2026-11-20T09:15:00Z',
  },
  // Recipient 7 (Sakib) has Notebook & Pen delivered, and XXL T-Shirt PENDING
  {
    id: 5,
    recipient_id: 7,
    gift_item_id: 6,
    distributed_by_id: 3,
    status: 'DELIVERED',
    distributed_at: '2026-11-20T10:05:00Z',
  },
  {
    id: 6,
    recipient_id: 7,
    gift_item_id: 7,
    distributed_by_id: 3,
    status: 'DELIVERED',
    distributed_at: '2026-11-20T10:05:00Z',
  },
  {
    id: 7,
    recipient_id: 7,
    gift_item_id: 5, // XXL T-Shirt
    distributed_by_id: 3,
    status: 'PENDING',
    distributed_at: '2026-11-20T10:05:00Z',
  },
];

let nextPrizeId = 7;
interface PrizeRecord {
  id: number;
  segment_name: string;
  position: string;
  prize_money: number;
  crest_included: boolean;
  winner_team_or_name: string;
  received_by_recipient_id: number | null;
  payment_method: PaymentMethod;
  transaction_or_receipt_no: string | null;
  is_handed_over: boolean;
  handed_over_by_id: number | null;
  handed_over_at: string | null;
}

const prizes: PrizeRecord[] = [
  {
    id: 1,
    segment_name: 'IUPC (Inter-University Programming Contest)',
    position: 'Champion',
    prize_money: 50000,
    crest_included: true,
    winner_team_or_name: 'BUET_Recursive_Zero',
    received_by_recipient_id: null,
    payment_method: 'BANK_TRANSFER',
    transaction_or_receipt_no: null,
    is_handed_over: false,
    handed_over_by_id: null,
    handed_over_at: null,
  },
  {
    id: 2,
    segment_name: 'IUPC (Inter-University Programming Contest)',
    position: '1st Runner Up',
    prize_money: 30000,
    crest_included: true,
    winner_team_or_name: 'BAUST_ByteBusters',
    received_by_recipient_id: 1,
    payment_method: 'BANK_TRANSFER',
    transaction_or_receipt_no: 'DBBL-2026-88412',
    is_handed_over: true,
    handed_over_by_id: 1,
    handed_over_at: '2026-11-20T15:30:00Z',
  },
  {
    id: 3,
    segment_name: 'National Hackathon',
    position: 'Champion',
    prize_money: 40000,
    crest_included: true,
    winner_team_or_name: 'RUET_CloudForge',
    received_by_recipient_id: null,
    payment_method: 'CHEQUE',
    transaction_or_receipt_no: null,
    is_handed_over: false,
    handed_over_by_id: null,
    handed_over_at: null,
  },
  {
    id: 4,
    segment_name: 'National Hackathon',
    position: '1st Runner Up',
    prize_money: 25000,
    crest_included: true,
    winner_team_or_name: 'KUET_NeuralNet',
    received_by_recipient_id: null,
    payment_method: 'CASH',
    transaction_or_receipt_no: null,
    is_handed_over: false,
    handed_over_by_id: null,
    handed_over_at: null,
  },
  {
    id: 5,
    segment_name: 'Project Showcasing',
    position: 'Champion',
    prize_money: 25000,
    crest_included: true,
    winner_team_or_name: 'BAUST_RoboSapiens',
    received_by_recipient_id: 7,
    payment_method: 'BKASH',
    transaction_or_receipt_no: 'BKX-90418273',
    is_handed_over: true,
    handed_over_by_id: 1,
    handed_over_at: '2026-11-20T16:10:00Z',
  },
  {
    id: 6,
    segment_name: 'UI/UX Designathon',
    position: 'Champion',
    prize_money: 15000,
    crest_included: true,
    winner_team_or_name: 'Nafisa Tabassum',
    received_by_recipient_id: null,
    payment_method: 'CASH',
    transaction_or_receipt_no: null,
    is_handed_over: false,
    handed_over_by_id: null,
    handed_over_at: null,
  },
];

// ---------------------------------------------------------------------------
// Helpers: Computed Fields, Atomic Locking & JWT Signing
// ---------------------------------------------------------------------------

let transactionChain: Promise<void> = Promise.resolve();
function withAtomicTransaction<T>(fn: () => T | Promise<T>): Promise<T> {
  const result = transactionChain.then(() => fn());
  transactionChain = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

function syncItemMetrics(item: GiftItem): GiftItem {
  item.remaining_quantity = Math.max(
    0,
    item.total_quantity - item.distributed_quantity,
  );
  item.low_stock_alert = item.remaining_quantity < 10;
  return item;
}

function serializeKit(kit: Omit<GiftKit, 'items'>): GiftKit {
  const items = kitItems
    .filter((ki) => ki.kit === kit.id)
    .map((ki) => {
      const item = giftItems.find((g) => g.id === ki.gift_item);
      return {
        ...ki,
        gift_item_detail: item ? syncItemMetrics({ ...item }) : undefined,
      };
    });
  return { ...kit, items };
}

function serializeDistribution(d: DistributionRecord): GiftDistribution {
  const rec = recipients.find((r) => r.id === d.recipient_id);
  const item = giftItems.find((g) => g.id === d.gift_item_id);
  const user = users.find((u) => u.id === d.distributed_by_id);
  return {
    id: d.id,
    recipient: d.recipient_id,
    recipient_name: rec?.full_name ?? 'Unknown',
    gift_item: d.gift_item_id,
    gift_item_name: item?.item_name ?? 'Unknown',
    gift_item_variant: item?.variant ?? null,
    distributed_by: d.distributed_by_id,
    distributed_by_username: user?.username ?? null,
    status: d.status,
    distributed_at: d.distributed_at,
  };
}

function serializePrize(p: PrizeRecord): Prize {
  const rec = recipients.find((r) => r.id === p.received_by_recipient_id);
  const user = users.find((u) => u.id === p.handed_over_by_id);
  return {
    id: p.id,
    segment_name: p.segment_name,
    position: p.position,
    prize_money: p.prize_money,
    crest_included: p.crest_included,
    winner_team_or_name: p.winner_team_or_name,
    received_by_recipient: p.received_by_recipient_id,
    received_by_name: rec?.full_name ?? null,
    payment_method: p.payment_method,
    transaction_or_receipt_no: p.transaction_or_receipt_no,
    is_handed_over: p.is_handed_over,
    handed_over_by: p.handed_over_by_id,
    handed_over_by_username: user?.username ?? null,
    handed_over_at: p.handed_over_at,
  };
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function signJwt(user: AuthUser): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12,
    }),
  );
  const signature = base64UrlEncode(
    crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${header}.${payload}`)
      .digest(),
  );
  return `${header}.${payload}.${signature}`;
}

function verifyJwt(token: string): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const expectedSig = base64UrlEncode(
    crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${header}.${payload}`)
      .digest(),
  );
  if (
    signature.length !== expectedSig.length ||
    !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))
  ) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      id: parsed.sub,
      username: parsed.username,
      full_name: parsed.full_name,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ detail: 'Authentication credentials were not provided.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const user = verifyJwt(token);
  if (!user) {
    res.status(401).json({ detail: 'Invalid or expired JWT token.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.authUser || req.authUser.role !== 'ADMIN') {
    res.status(403).json({
      detail:
        'Admin privileges required for inventory, kit, prize, and analytics operations.',
    });
    return;
  }
  next();
}

// ---------------------------------------------------------------------------
// Express App & REST API Routes
// ---------------------------------------------------------------------------

async function startServer() {
  const app = express();
  app.use(express.json());

  // 1. Authentication (JWT)
  app.post('/api/auth/token/', (req: Request, res: Response) => {
    const username = String(req.body?.username ?? '').trim();
    const password = String(req.body?.password ?? '');

    const user = users.find((u) => u.username === username);
    if (!user || user.passwordHash !== hashPassword(password)) {
      res.status(401).json({ detail: 'Invalid username or password.' });
      return;
    }

    const authUser: AuthUser = {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
    };
    res.json({
      access: signJwt(authUser),
      user: authUser,
    });
  });

  app.get('/api/auth/me/', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.authUser });
  });

  // 2. Gift Items CRUD (Admin mutations, Authenticated read)
  app.get('/api/items/', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json(giftItems.map((i) => syncItemMetrics({ ...i })));
  });

  app.post('/api/items/', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const item_name = String(req.body?.item_name ?? '').trim();
    const variant = req.body?.variant ? String(req.body.variant).trim() : null;
    const total_quantity = Number(req.body?.total_quantity);

    if (!item_name || !Number.isInteger(total_quantity) || total_quantity < 0) {
      res.status(400).json({ detail: 'Valid item_name and non-negative integer total_quantity required.' });
      return;
    }

    const duplicate = giftItems.some(
      (i) =>
        i.item_name.toLowerCase() === item_name.toLowerCase() &&
        (i.variant ?? '').toLowerCase() === (variant ?? '').toLowerCase(),
    );
    if (duplicate) {
      res.status(409).json({ detail: 'A GiftItem with this name and variant already exists.' });
      return;
    }

    const newItem: GiftItem = syncItemMetrics({
      id: nextItemId++,
      item_name,
      variant,
      total_quantity,
      distributed_quantity: 0,
      remaining_quantity: total_quantity,
      low_stock_alert: total_quantity < 10,
    });
    giftItems.push(newItem);
    res.status(201).json(newItem);
  });

  app.patch('/api/items/:id/', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const item = giftItems.find((i) => i.id === id);
    if (!item) {
      res.status(404).json({ detail: 'GiftItem not found.' });
      return;
    }

    if (req.body?.total_quantity !== undefined) {
      const newTotal = Number(req.body.total_quantity);
      if (!Number.isInteger(newTotal) || newTotal < item.distributed_quantity) {
        res.status(400).json({
          detail: `total_quantity (${newTotal}) cannot be less than already distributed_quantity (${item.distributed_quantity}).`,
        });
        return;
      }
      item.total_quantity = newTotal;
    }
    if (req.body?.item_name !== undefined) {
      item.item_name = String(req.body.item_name).trim() || item.item_name;
    }
    if (req.body?.variant !== undefined) {
      item.variant = req.body.variant ? String(req.body.variant).trim() : null;
    }

    res.json(syncItemMetrics(item));
  });

  app.delete('/api/items/:id/', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const idx = giftItems.findIndex((i) => i.id === id);
    if (idx === -1) {
      res.status(404).json({ detail: 'GiftItem not found.' });
      return;
    }
    const hasDist = distributions.some((d) => d.gift_item_id === id);
    if (hasDist) {
      res.status(409).json({ detail: 'Cannot delete a GiftItem that already has distribution records.' });
      return;
    }
    giftItems.splice(idx, 1);
    res.status(204).send();
  });

  // 3. Gift Kits & Kit Items (Admin)
  app.get('/api/kits/', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json(giftKits.map(serializeKit));
  });

  app.post('/api/kits/', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const kit_name = String(req.body?.kit_name ?? '').trim();
    const target_role = String(req.body?.target_role ?? '').trim() as 'PARTICIPANT' | 'JUDGE' | 'GUEST';
    if (!kit_name || !['PARTICIPANT', 'JUDGE', 'GUEST'].includes(target_role)) {
      res.status(400).json({ detail: 'Valid kit_name and target_role (PARTICIPANT, JUDGE, GUEST) required.' });
      return;
    }
    const created = { id: nextKitId++, kit_name, target_role };
    giftKits.push(created);
    res.status(201).json(serializeKit(created));
  });

  app.post('/api/kit-items/', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const kitId = Number(req.body?.kit);
    const giftItemId = Number(req.body?.gift_item);
    const quantityPerKit = Number(req.body?.quantity_per_kit ?? 1);
    if (!giftKits.some((k) => k.id === kitId) || !giftItems.some((g) => g.id === giftItemId)) {
      res.status(404).json({ detail: 'Kit or GiftItem not found.' });
      return;
    }
    if (kitItems.some((ki) => ki.kit === kitId && ki.gift_item === giftItemId)) {
      res.status(409).json({ detail: 'GiftItem is already included in this kit.' });
      return;
    }
    const created = {
      id: nextKitItemId++,
      kit: kitId,
      gift_item: giftItemId,
      quantity_per_kit: Math.max(1, quantityPerKit),
    };
    kitItems.push(created);
    res.status(201).json(created);
  });

  app.delete('/api/kit-items/:id/', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const idx = kitItems.findIndex((ki) => ki.id === id);
    if (idx === -1) {
      res.status(404).json({ detail: 'KitItem not found.' });
      return;
    }
    kitItems.splice(idx, 1);
    res.status(204).send();
  });

  // 4. Recipients & QR Code Scan
  app.get('/api/recipients/', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json(recipients);
  });

  app.post('/api/recipients/', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const full_name = String(req.body?.full_name ?? '').trim();
    const role = String(req.body?.role ?? 'PARTICIPANT').trim() as Recipient['role'];
    const tshirt_size = String(req.body?.tshirt_size ?? 'L').trim() as Recipient['tshirt_size'];
    const phone = String(req.body?.phone ?? '').trim();
    const segment_name = req.body?.segment_name ? String(req.body.segment_name).trim() : null;
    const team_name = req.body?.team_name ? String(req.body.team_name).trim() : null;

    if (!full_name || !phone) {
      res.status(400).json({ detail: 'full_name and phone are required.' });
      return;
    }
    const id = nextRecipientId++;
    const hashSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const prefix = role[0];
    const created: Recipient = {
      id,
      qr_code_hash: `BAUST-FEST-2026-${prefix}${String(id).padStart(3, '0')}-${hashSuffix}`,
      full_name,
      role,
      segment_name,
      team_name,
      tshirt_size,
      phone,
    };
    recipients.push(created);
    res.status(201).json(created);
  });

  app.get('/api/recipients/scan/:qr_code_hash/', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const qrHash = decodeURIComponent(String(req.params.qr_code_hash ?? '')).trim();
    const recipient = recipients.find(
      (r) => r.qr_code_hash.toLowerCase() === qrHash.toLowerCase(),
    );
    if (!recipient) {
      res.status(404).json({ detail: 'Invalid or unrecognized QR code hash.' });
      return;
    }

    const kit = giftKits.find((k) => k.target_role === recipient.role) ?? null;
    const recipientDistributions = distributions.filter(
      (d) => d.recipient_id === recipient.id,
    );

    const resolvedItems = [];
    if (kit) {
      const members = kitItems.filter((ki) => ki.kit === kit.id);
      for (const ki of members) {
        const baseItem = giftItems.find((g) => g.id === ki.gift_item);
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
              (g.variant ?? '').toUpperCase() === recipient.tshirt_size.toUpperCase(),
          );
          if (matched) {
            resolvedItem = matched;
          }
        }

        syncItemMetrics(resolvedItem);
        const existing = recipientDistributions.find(
          (d) => d.gift_item_id === resolvedItem.id,
        );
        const user = existing
          ? users.find((u) => u.id === existing.distributed_by_id)
          : null;

        resolvedItems.push({
          gift_item_id: resolvedItem.id,
          item_name: resolvedItem.item_name,
          variant: resolvedItem.variant,
          quantity_per_kit: ki.quantity_per_kit,
          remaining_quantity: resolvedItem.remaining_quantity,
          low_stock_alert: resolvedItem.low_stock_alert,
          distribution_status: existing ? existing.status : 'NOT_DISTRIBUTED',
          distributed_at: existing ? existing.distributed_at : null,
          distributed_by: user ? user.username : null,
        });
      }
    }

    const allDelivered =
      resolvedItems.length > 0 &&
      resolvedItems.every((i) => i.distribution_status === 'DELIVERED');

    res.json({
      recipient,
      assigned_kit: kit
        ? { id: kit.id, kit_name: kit.kit_name, target_role: kit.target_role }
        : null,
      items: resolvedItems,
      all_delivered: allDelivered,
    });
  });

  // 5. Atomic Handover Endpoint & Distribution Log
  app.get('/api/distributions/', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    const sorted = [...distributions]
      .sort((a, b) => b.distributed_at.localeCompare(a.distributed_at))
      .map(serializeDistribution);
    res.json(sorted);
  });

  app.post('/api/distributions/handover/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const recipientId = Number(req.body?.recipient_id);
    const deliveredIds: number[] = Array.isArray(req.body?.delivered_item_ids)
      ? Array.from(new Set(req.body.delivered_item_ids.map(Number)))
      : [];
    const pendingIds: number[] = Array.isArray(req.body?.pending_item_ids)
      ? Array.from(new Set(req.body.pending_item_ids.map(Number)))
      : [];

    if (!deliveredIds.length && !pendingIds.length) {
      res.status(400).json({
        detail: 'Provide at least one item in delivered_item_ids or pending_item_ids.',
      });
      return;
    }

    const overlap = deliveredIds.filter((id) => pendingIds.includes(id));
    if (overlap.length > 0) {
      res.status(400).json({
        detail: `Items [${overlap.join(', ')}] cannot be both DELIVERED and PENDING.`,
      });
      return;
    }

    const outcome = await withAtomicTransaction(() => {
      const recipient = recipients.find((r) => r.id === recipientId);
      if (!recipient) {
        return { status: 404, body: { detail: 'Recipient not found.' } };
      }

      const kit = giftKits.find((k) => k.target_role === recipient.role);
      const qtyMap = new Map<number, number>();
      if (kit) {
        for (const ki of kitItems.filter((x) => x.kit === kit.id)) {
          qtyMap.set(ki.gift_item, ki.quantity_per_kit);
        }
      }

      // Pre-validate all delivered items atomically before mutating state (rollback guarantee)
      for (const itemId of deliveredIds) {
        const item = giftItems.find((g) => g.id === itemId);
        if (!item) {
          return { status: 404, body: { detail: `GiftItem ${itemId} not found.` } };
        }
        syncItemMetrics(item);

        const alreadyDelivered = distributions.some(
          (d) =>
            d.recipient_id === recipient.id &&
            d.gift_item_id === item.id &&
            d.status === 'DELIVERED',
        );
        if (alreadyDelivered) {
          return {
            status: 409,
            body: {
              detail: `Duplicate delivery blocked: "${item.item_name}${item.variant ? ` (${item.variant})` : ''}" was already delivered to ${recipient.full_name}.`,
            },
          };
        }

        const requiredQty = qtyMap.get(item.id) ?? 1;
        if (item.remaining_quantity < requiredQty) {
          return {
            status: 400,
            body: {
              detail: `Insufficient stock for "${item.item_name}${item.variant ? ` (${item.variant})` : ''}". Remaining: ${item.remaining_quantity}, Required: ${requiredQty}.`,
            },
          };
        }
      }

      const touched: DistributionRecord[] = [];
      const now = new Date().toISOString();

      for (const itemId of deliveredIds) {
        const item = giftItems.find((g) => g.id === itemId)!;
        const requiredQty = qtyMap.get(item.id) ?? 1;
        item.distributed_quantity += requiredQty;
        syncItemMetrics(item);

        const pendingRec = distributions.find(
          (d) =>
            d.recipient_id === recipient.id &&
            d.gift_item_id === item.id &&
            d.status === 'PENDING',
        );
        if (pendingRec) {
          pendingRec.status = 'DELIVERED';
          pendingRec.distributed_by_id = req.authUser?.id ?? null;
          pendingRec.distributed_at = now;
          touched.push(pendingRec);
        } else {
          const rec: DistributionRecord = {
            id: nextDistributionId++,
            recipient_id: recipient.id,
            gift_item_id: item.id,
            distributed_by_id: req.authUser?.id ?? null,
            status: 'DELIVERED',
            distributed_at: now,
          };
          distributions.push(rec);
          touched.push(rec);
        }
      }

      for (const itemId of pendingIds) {
        const item = giftItems.find((g) => g.id === itemId);
        if (!item) {
          return { status: 404, body: { detail: `GiftItem ${itemId} not found.` } };
        }
        const alreadyExists = distributions.find(
          (d) => d.recipient_id === recipient.id && d.gift_item_id === item.id,
        );
        if (!alreadyExists) {
          const rec: DistributionRecord = {
            id: nextDistributionId++,
            recipient_id: recipient.id,
            gift_item_id: item.id,
            distributed_by_id: req.authUser?.id ?? null,
            status: 'PENDING',
            distributed_at: now,
          };
          distributions.push(rec);
          touched.push(rec);
        } else {
          touched.push(alreadyExists);
        }
      }

      return {
        status: 200,
        body: {
          message: 'Handover recorded successfully.',
          distributions: touched.map(serializeDistribution),
        },
      };
    });

    res.status(outcome.status).json(outcome.body);
  });

  // 6. Prizes & Handover (Admin)
  app.get('/api/prizes/', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json(prizes.map(serializePrize));
  });

  app.post('/api/prizes/', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const segment_name = String(req.body?.segment_name ?? '').trim();
    const position = String(req.body?.position ?? '').trim();
    const winner_team_or_name = String(req.body?.winner_team_or_name ?? '').trim();
    const prize_money = Number(req.body?.prize_money);
    const crest_included = Boolean(req.body?.crest_included ?? true);

    if (!segment_name || !position || !winner_team_or_name || Number.isNaN(prize_money) || prize_money < 0) {
      res.status(400).json({ detail: 'Valid segment_name, position, winner_team_or_name, and prize_money required.' });
      return;
    }
    const created: PrizeRecord = {
      id: nextPrizeId++,
      segment_name,
      position,
      prize_money,
      crest_included,
      winner_team_or_name,
      received_by_recipient_id: null,
      payment_method: 'CASH',
      transaction_or_receipt_no: null,
      is_handed_over: false,
      handed_over_by_id: null,
      handed_over_at: null,
    };
    prizes.push(created);
    res.status(201).json(serializePrize(created));
  });

  app.post('/api/prizes/:id/handover/', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const prizeId = Number(req.params.id);
    const payment_method = String(req.body?.payment_method ?? '').trim() as PaymentMethod;
    const transaction_or_receipt_no = req.body?.transaction_or_receipt_no
      ? String(req.body.transaction_or_receipt_no).trim()
      : null;
    const received_by_recipient_id = req.body?.received_by_recipient_id
      ? Number(req.body.received_by_recipient_id)
      : null;

    if (!['CASH', 'BANK_TRANSFER', 'BKASH', 'CHEQUE'].includes(payment_method)) {
      res.status(400).json({ detail: 'Valid payment_method required.' });
      return;
    }
    if (
      ['BANK_TRANSFER', 'BKASH', 'CHEQUE'].includes(payment_method) &&
      !transaction_or_receipt_no
    ) {
      res.status(400).json({
        detail: `Transaction or receipt reference is required for ${payment_method}.`,
      });
      return;
    }

    const outcome = await withAtomicTransaction(() => {
      const prize = prizes.find((p) => p.id === prizeId);
      if (!prize) {
        return { status: 404, body: { detail: 'Prize not found.' } };
      }
      if (prize.is_handed_over) {
        return {
          status: 409,
          body: {
            detail: `Prize "${prize.segment_name} - ${prize.position}" was already handed over.`,
          },
        };
      }
      if (
        received_by_recipient_id &&
        !recipients.some((r) => r.id === received_by_recipient_id)
      ) {
        return { status: 404, body: { detail: 'Selected recipient not found.' } };
      }

      prize.received_by_recipient_id = received_by_recipient_id;
      prize.payment_method = payment_method;
      prize.transaction_or_receipt_no = transaction_or_receipt_no;
      prize.is_handed_over = true;
      prize.handed_over_by_id = req.authUser?.id ?? null;
      prize.handed_over_at = new Date().toISOString();

      return { status: 200, body: serializePrize(prize) };
    });

    res.status(outcome.status).json(outcome.body);
  });

  // 7. Live Analytics Dashboard (Admin Only)
  app.get('/api/dashboard/stats/', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const synced = giftItems.map((i) => syncItemMetrics({ ...i }));
    const total_stock = synced.reduce((acc, i) => acc + i.total_quantity, 0);
    const total_distributed = synced.reduce((acc, i) => acc + i.distributed_quantity, 0);
    const low_stock_items = synced.filter((i) => i.low_stock_alert);

    const tshirt_size_stock = synced
      .filter((i) => i.item_name.toLowerCase().includes('t-shirt'))
      .map((i) => ({
        id: i.id,
        variant: i.variant ?? 'N/A',
        total_quantity: i.total_quantity,
        distributed_quantity: i.distributed_quantity,
        remaining_quantity: i.remaining_quantity,
        low_stock_alert: i.low_stock_alert,
      }));

    const leaderboardMap = new Map<number, { id: number; username: string; count: number }>();
    for (const d of distributions) {
      if (d.status !== 'DELIVERED' || !d.distributed_by_id) continue;
      const u = users.find((x) => x.id === d.distributed_by_id);
      if (!u) continue;
      const entry = leaderboardMap.get(u.id) ?? {
        id: u.id,
        username: u.username,
        count: 0,
      };
      entry.count += 1;
      leaderboardMap.set(u.id, entry);
    }

    const volunteer_leaderboard = Array.from(leaderboardMap.values())
      .sort((a, b) => b.count - a.count)
      .map((entry) => ({
        distributed_by__id: entry.id,
        distributed_by__username: entry.username,
        delivered_count: entry.count,
      }));

    const handed_over_count = prizes.filter((p) => p.is_handed_over).length;
    const total_prize_money = prizes.reduce((sum, p) => sum + p.prize_money, 0);

    res.json({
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
      pending_distributions_count: distributions.filter((d) => d.status === 'PENDING').length,
    });
  });

  // 8. Django & Flutter Source Deliverables Endpoint
  app.get('/api/deliverables/', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    const manifest: Array<Omit<DeliverableFile, 'content'>> = [
      { path: 'deliverables/backend/fest_gifts/models.py', category: 'backend', language: 'python' },
      { path: 'deliverables/backend/fest_gifts/serializers.py', category: 'backend', language: 'python' },
      { path: 'deliverables/backend/fest_gifts/permissions.py', category: 'backend', language: 'python' },
      { path: 'deliverables/backend/fest_gifts/views.py', category: 'backend', language: 'python' },
      { path: 'deliverables/backend/fest_gifts/urls.py', category: 'backend', language: 'python' },
      { path: 'deliverables/flutter_app/pubspec.yaml', category: 'flutter', language: 'yaml' },
      { path: 'deliverables/flutter_app/lib/main.dart', category: 'flutter', language: 'dart' },
      { path: 'deliverables/flutter_app/lib/models/fest_models.dart', category: 'flutter', language: 'dart' },
      { path: 'deliverables/flutter_app/lib/services/api_service.dart', category: 'flutter', language: 'dart' },
      { path: 'deliverables/flutter_app/lib/providers/fest_provider.dart', category: 'flutter', language: 'dart' },
      { path: 'deliverables/flutter_app/lib/screens/admin_dashboard_screen.dart', category: 'flutter', language: 'dart' },
      { path: 'deliverables/flutter_app/lib/screens/volunteer_scanner_screen.dart', category: 'flutter', language: 'dart' },
      { path: 'deliverables/flutter_app/lib/screens/prize_management_screen.dart', category: 'flutter', language: 'dart' },
    ];

    const files: DeliverableFile[] = manifest.map((entry) => {
      const abs = path.resolve(process.cwd(), entry.path);
      const content = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : '';
      return { ...entry, content };
    });

    res.json({ files });
  });

  // Vite dev middleware or production static build
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BAUST CSE Fest Gift & Prize server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
