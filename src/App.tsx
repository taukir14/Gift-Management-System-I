import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Boxes,
  Code2,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { DistributionLogView } from './components/DistributionLogView';
import { InventoryKitsView } from './components/InventoryKitsView';
import { PrizeManagementView } from './components/PrizeManagementView';
import { QrScannerView } from './components/QrScannerView';
import { SourceDeliverablesView } from './components/SourceDeliverablesView';
import { ApiError, clearStoredToken, festApi, getStoredToken } from './lib/api';
import type {
  AuthUser,
  DashboardStats,
  GiftDistribution,
  GiftItem,
  GiftKit,
  Prize,
  Recipient,
} from './types/fest';

type NavTab =
  | 'dashboard'
  | 'scanner'
  | 'inventory'
  | 'prizes'
  | 'logs'
  | 'source';

const TAB_LABELS: Record<NavTab, string> = {
  dashboard: 'Operations Dashboard',
  scanner: 'Volunteer QR Desk',
  inventory: 'Inventory & Kits',
  prizes: 'Prize Management',
  logs: 'Distribution Log',
  source: 'Django & Flutter Source',
};

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loginUsername, setLoginUsername] = useState('admin_baust');
  const [loginPassword, setLoginPassword] = useState('fest2026admin');

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [items, setItems] = useState<GiftItem[]>([]);
  const [kits, setKits] = useState<GiftKit[]>([]);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [distributions, setDistributions] = useState<GiftDistribution[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  const loadWorkspaceData = useCallback(async (currentUser: AuthUser) => {
    setDataLoading(true);
    setStatsError(null);
    try {
      const [itemsRes, kitsRes, recipientsRes, prizesRes, distRes] =
        await Promise.all([
          festApi.getItems(),
          festApi.getKits(),
          festApi.getRecipients(),
          festApi.getPrizes(),
          festApi.getDistributions(),
        ]);
      setItems(itemsRes);
      setKits(kitsRes);
      setRecipients(recipientsRes);
      setPrizes(prizesRes);
      setDistributions(distRes);

      if (currentUser.role === 'ADMIN') {
        const statsRes = await festApi.getDashboardStats();
        setStats(statsRes);
      } else {
        setStats(null);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearStoredToken();
        setUser(null);
      } else if (err instanceof ApiError) {
        setStatsError(err.message);
      }
    } finally {
      setDataLoading(false);
    }
  }, []);

  const signInWithCredentials = useCallback(
    async (username: string, password: string) => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        const res = await festApi.login(username, password);
        setUser(res.user);
        setActiveTab(res.user.role === 'ADMIN' ? 'dashboard' : 'scanner');
        await loadWorkspaceData(res.user);
      } catch (err) {
        setAuthError(
          err instanceof ApiError ? err.message : 'Authentication failed.',
        );
      } finally {
        setAuthLoading(false);
      }
    },
    [loadWorkspaceData],
  );

  useEffect(() => {
    const init = async () => {
      const existing = getStoredToken();
      if (existing) {
        try {
          const meRes = await festApi.me();
          setUser(meRes.user);
          setActiveTab(meRes.user.role === 'ADMIN' ? 'dashboard' : 'scanner');
          await loadWorkspaceData(meRes.user);
          setAuthLoading(false);
          return;
        } catch {
          clearStoredToken();
        }
      }
      // Establish initial Admin JWT session automatically for immediate workspace access
      await signInWithCredentials('admin_baust', 'fest2026admin');
    };
    init();
  }, [loadWorkspaceData, signInWithCredentials]);

  const handleLogout = () => {
    clearStoredToken();
    setUser(null);
    setStats(null);
  };

  if (authLoading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Initializing BAUST CSE National Fest console...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md border border-slate-200 bg-white p-8">
          <p className="text-xs font-medium text-teal-700">
            BAUST CSE National Fest
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">
            Gift &amp; Prize Management
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Sign in with an Admin or Volunteer JWT account to access operations.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              signInWithCredentials(loginUsername, loginPassword);
            }}
            className="mt-6 space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Username
              </label>
              <input
                type="text"
                required
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                className="mt-1 w-full border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Password
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="mt-1 w-full border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>

            {authError && (
              <div className="border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-teal-700 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {authLoading ? 'Signing in...' : 'Sign In with JWT'}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-5">
            <p className="text-xs font-medium text-slate-500">
              Quick Role Session (Real JWT Auth)
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  signInWithCredentials('admin_baust', 'fest2026admin')
                }
                className="border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
              >
                Admin Session
              </button>
              <button
                type="button"
                onClick={() =>
                  signInWithCredentials('volunteer_tariq', 'volunteer2026')
                }
                className="border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
              >
                Volunteer Session
              </button>
            </div>
          </div>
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
      label: 'Volunteer QR Desk',
      icon: QrCode,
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
    {
      id: 'source',
      label: 'Django & Flutter Source',
      icon: Code2,
    },
  ];

  const visibleNav = navItems.filter(
    (item) => !item.adminOnly || user.role === 'ADMIN',
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900 text-slate-200">
      <div>
        <div className="border-b border-slate-800 px-5 py-5">
          <p className="text-xs font-medium text-teal-400">
            BAUST CSE National Fest
          </p>
          <p className="mt-1 font-display text-base font-semibold tracking-tight text-white">
            Gift &amp; Prize Module
          </p>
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

      {/* RBAC Role Switcher & Session Footer */}
      <div className="border-t border-slate-800 p-4 space-y-3">
        <div>
          <p className="text-[11px] font-medium text-slate-400">
            Authenticated Role ({user.role})
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-white">
            {user.full_name}
          </p>
          <p className="font-mono text-[11px] text-slate-400">@{user.username}</p>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() =>
              signInWithCredentials('admin_baust', 'fest2026admin')
            }
            className={`px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              user.role === 'ADMIN'
                ? 'bg-slate-700 text-white'
                : 'border border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Admin JWT
          </button>
          <button
            type="button"
            onClick={() =>
              signInWithCredentials('volunteer_tariq', 'volunteer2026')
            }
            className={`px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              user.role === 'VOLUNTEER'
                ? 'bg-slate-700 text-white'
                : 'border border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Volunteer JWT
          </button>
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
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb on Left, 1 Primary Action on Right */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-8 border-b border-slate-200 bg-white px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-1.5 text-slate-600 hover:text-slate-900 lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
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

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden items-center gap-1.5 text-xs font-medium text-slate-600 md:inline-flex whitespace-nowrap">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
              Role: {user.role}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('scanner')}
              className="bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              Scan QR Pass
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-6 lg:p-8">
          {activeTab === 'dashboard' && user.role === 'ADMIN' && (
            <AdminDashboardView
              stats={stats}
              items={items}
              loading={dataLoading}
              error={statsError}
              onRefresh={() => loadWorkspaceData(user)}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'scanner' && (
            <QrScannerView
              recipients={recipients}
              onHandoverComplete={() => loadWorkspaceData(user)}
            />
          )}

          {activeTab === 'inventory' && user.role === 'ADMIN' && (
            <InventoryKitsView
              items={items}
              kits={kits}
              recipients={recipients}
              onRefresh={() => loadWorkspaceData(user)}
            />
          )}

          {activeTab === 'prizes' && user.role === 'ADMIN' && (
            <PrizeManagementView
              prizes={prizes}
              recipients={recipients}
              onRefresh={() => loadWorkspaceData(user)}
            />
          )}

          {activeTab === 'logs' && (
            <DistributionLogView
              distributions={distributions}
              onRefresh={() => loadWorkspaceData(user)}
            />
          )}

          {activeTab === 'source' && <SourceDeliverablesView />}
        </main>
      </div>
    </div>
  );
}
