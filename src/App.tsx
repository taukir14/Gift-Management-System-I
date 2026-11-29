import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Award,
  Boxes,
  Gift,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { DignitaryGiftView } from './components/DignitaryGiftView';
import { DistributionLogView } from './components/DistributionLogView';
import { InventoryKitsView } from './components/InventoryKitsView';
import { PrizeManagementView } from './components/PrizeManagementView';
import { QrScannerView } from './components/QrScannerView';
import { auth, testConnection } from './lib/firebase';
import {
  computeDashboardStats,
  seedInitialFestDataIfEmpty,
  signInWithGoogle,
  signOutUser,
  subscribeDistributions,
  subscribeGiftItems,
  subscribeGiftKits,
  subscribeKitItems,
  subscribePrizes,
  subscribeRecipients,
  subscribeStaffUsers,
  syncUserProfile,
} from './lib/firestoreService';
import type {
  AuthUser,
  GiftDistribution,
  GiftItem,
  GiftKit,
  KitItem,
  Prize,
  Recipient,
} from './types/fest';

type NavTab =
  | 'dashboard'
  | 'scanner'
  | 'dignitary'
  | 'inventory'
  | 'prizes'
  | 'logs';

const TAB_LABELS: Record<NavTab, string> = {
  dashboard: 'Operations Dashboard',
  scanner: 'Participant QR Desk',
  dignitary: 'Teacher & Judge Kits',
  inventory: 'Inventory & Kits',
  prizes: 'Prize Management',
  logs: 'Distribution Log',
};

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [items, setItems] = useState<GiftItem[]>([]);
  const [rawKits, setRawKits] = useState<Omit<GiftKit, 'items'>[]>([]);
  const [kitItems, setKitItems] = useState<KitItem[]>([]);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [distributions, setDistributions] = useState<GiftDistribution[]>([]);
  const [staffUsers, setStaffUsers] = useState<AuthUser[]>([]);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Firebase Auth Session Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setAuthError(null);
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      try {
        await testConnection();
        const profile = await syncUserProfile(fbUser);
        setUser(profile);
        setActiveTab(profile.role === 'ADMIN' ? 'dashboard' : 'scanner');

        if (profile.role === 'ADMIN') {
          setSeeding(true);
          try {
            await seedInitialFestDataIfEmpty(profile);
          } finally {
            setSeeding(false);
          }
        }
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Unable to initialize Firebase session.',
        );
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  // Real-time Firestore Subscriptions (only active when signed in)
  useEffect(() => {
    if (!user) {
      setItems([]);
      setRawKits([]);
      setKitItems([]);
      setRecipients([]);
      setPrizes([]);
      setDistributions([]);
      setStaffUsers([]);
      return;
    }

    setSyncError(null);
    const onErr = (err: Error) => {
      setSyncError(err.message);
    };

    const unsubs = [
      subscribeGiftItems(setItems, onErr),
      subscribeGiftKits(setRawKits, onErr),
      subscribeKitItems(setKitItems, onErr),
      subscribeRecipients(setRecipients, onErr),
      subscribeDistributions(setDistributions, onErr),
      subscribePrizes(setPrizes, onErr),
    ];

    if (user.role === 'ADMIN') {
      unsubs.push(subscribeStaffUsers(setStaffUsers, onErr));
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [user]);

  const kits: GiftKit[] = useMemo(() => {
    const itemMap = new Map(items.map((i) => [i.id, i]));
    return rawKits.map((k) => ({
      ...k,
      items: kitItems
        .filter((ki) => ki.kit_id === k.id)
        .map((ki) => ({
          ...ki,
          gift_item_detail: itemMap.get(ki.gift_item_id),
        })),
    }));
  }, [rawKits, kitItems, items]);

  const stats = useMemo(
    () => computeDashboardStats(items, distributions, prizes, recipients),
    [items, distributions, prizes, recipients],
  );

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google sign-in failed.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await signOutUser();
    setUser(null);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Connecting to BAUST CSE Fest Firebase workspace...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md border border-slate-200 bg-white p-8">
          <div className="flex items-center gap-3.5 border-b border-slate-100 pb-5">
            <img
              src="/assets/aistudio/image_4b7d5cbf.png"
              alt="BAUST Logo"
              className="h-12 w-12 shrink-0 rounded-full border border-slate-200 bg-white p-0.5 object-contain"
            />
            <div>
              <p className="text-xs font-medium text-teal-700">
                BAUST CSE National Fest
              </p>
              <h1 className="mt-0.5 text-xl font-semibold text-slate-900">
                Gift &amp; Prize Management
              </h1>
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-slate-600">
            Sign in with your Google account to access real-time Firestore gift inventory, QR pass verification, and prize disbursement logs.
          </p>

          <div className="mt-4 border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 space-y-1">
            <p className="font-medium text-slate-800">Role Access Policy</p>
            <p>
              Organizing Admin accounts access full stock, kit, prize, and staff role controls. Verified volunteer accounts access Participant QR and Teacher &amp; Judge gift desks.
            </p>
          </div>

          {authError && (
            <div className="mt-4 border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleSignIn}
            className="mt-6 flex w-full items-center justify-center gap-2.5 bg-teal-700 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {signingIn ? 'Signing in with Google...' : 'Sign in with Google'}
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof LayoutDashboard;
    adminOnly?: boolean;
  }> = [
    {
      id: 'dashboard',
      label: 'Operations Dashboard',
      icon: LayoutDashboard,
      adminOnly: true,
    },
    {
      id: 'scanner',
      label: 'Participant QR Desk',
      icon: QrCode,
    },
    {
      id: 'dignitary',
      label: 'Teacher & Judge Kits',
      icon: Gift,
    },
    {
      id: 'inventory',
      label: 'Inventory & Kits',
      icon: Boxes,
      adminOnly: true,
    },
    {
      id: 'prizes',
      label: 'Prize Management',
      icon: Award,
      adminOnly: true,
    },
    {
      id: 'logs',
      label: 'Distribution Log',
      icon: History,
    },
  ];

  const visibleNav = navItems.filter(
    (item) => !item.adminOnly || user.role === 'ADMIN',
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900 text-slate-200">
      <div>
        <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-4">
          <img
            src="/assets/aistudio/image_4b7d5cbf.png"
            alt="BAUST Logo"
            className="h-10 w-10 shrink-0 rounded-full bg-white p-0.5 object-contain"
          />
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-teal-400">
              BAUST CSE National Fest
            </p>
            <p className="mt-0.5 truncate font-display text-base font-semibold tracking-tight text-white">
              Gift &amp; Prize Module
            </p>
          </div>
        </div>

        <nav className="space-y-1 px-3 py-4">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-800 p-4 space-y-3">
        <div>
          <p className="text-[11px] font-medium text-teal-400">
            {user.role} SESSION
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-white">
            {user.full_name}
          </p>
          <p className="truncate font-mono text-[11px] text-slate-400">
            {user.email}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 border border-slate-700 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-8 border-b border-slate-200 bg-white px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-1.5 text-slate-600 hover:text-slate-900 lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
            <div className="flex items-center gap-2 truncate text-sm">
              <span className="hidden font-medium text-slate-500 sm:inline whitespace-nowrap">
                BAUST CSE National Fest
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-slate-900">
                {TAB_LABELS[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden items-center gap-1.5 text-xs font-medium text-slate-600 md:inline-flex whitespace-nowrap">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
              Role: {user.role}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('scanner')}
              className="bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              Scan Participant QR
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dignitary')}
              className="border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Teacher &amp; Judge Kits
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-6 lg:p-8">
          {seeding && (
            <div className="mb-6 border border-teal-200 bg-teal-50 px-4 py-3 text-xs text-teal-900">
              Seeding initial BAUST CSE Fest inventory, kits, recipients, and prizes in Firestore...
            </div>
          )}

          {syncError && (
            <div className="mb-6 border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
              Firestore sync notice: {syncError}
            </div>
          )}

          {activeTab === 'dashboard' && user.role === 'ADMIN' && (
            <AdminDashboardView
              stats={stats}
              items={items}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'scanner' && (
            <QrScannerView
              recipients={recipients}
              kits={kits}
              giftItems={items}
              kitItems={kitItems}
              distributions={distributions}
              currentUser={user}
              onSwitchToDignitaryDesk={() => setActiveTab('dignitary')}
            />
          )}

          {activeTab === 'dignitary' && (
            <DignitaryGiftView
              recipients={recipients}
              kits={kits}
              giftItems={items}
              kitItems={kitItems}
              distributions={distributions}
              currentUser={user}
            />
          )}

          {activeTab === 'inventory' && user.role === 'ADMIN' && (
            <InventoryKitsView
              items={items}
              kits={kits}
              kitItems={kitItems}
              recipients={recipients}
              distributions={distributions}
              staffUsers={staffUsers}
              currentUser={user}
            />
          )}

          {activeTab === 'prizes' && user.role === 'ADMIN' && (
            <PrizeManagementView
              prizes={prizes}
              recipients={recipients}
              currentUser={user}
            />
          )}

          {activeTab === 'logs' && (
            <DistributionLogView
              distributions={distributions}
              recipients={recipients}
              kits={kits}
              kitItems={kitItems}
              currentUser={user}
            />
          )}
        </main>
      </div>
    </div>
  );
}
