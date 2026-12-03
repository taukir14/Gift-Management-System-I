import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Clock,
  Gift,
  Lock,
  PackageCheck,
  Search,
} from 'lucide-react';
import type {
  AuthUser,
  DashboardStats,
  GiftDistribution,
  GiftItem,
  Recipient,
  UserRole,
} from '../types/fest';

interface AdminDashboardViewProps {
  stats: DashboardStats;
  items: GiftItem[];
  distributions: GiftDistribution[];
  recipients: Recipient[];
  currentUser: AuthUser;
  userRole: UserRole;
  onNavigate: (
    tab: 'scanner' | 'dignitary' | 'inventory' | 'prizes' | 'logs',
  ) => void;
}

export function AdminDashboardView({
  stats,
  items,
  distributions,
  recipients,
  currentUser,
  userRole,
  onNavigate,
}: AdminDashboardViewProps) {
  const isAdmin = userRole === 'ADMIN';
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerFilter, setLedgerFilter] = useState<
    'ALL' | 'LOW' | 'OUT' | 'OK'
  >('ALL');

  const distPct =
    stats.inventory.total_stock > 0
      ? Math.round(
          (stats.inventory.total_distributed / stats.inventory.total_stock) * 100,
        )
      : 0;

  const filteredItems = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (ledgerFilter === 'OUT' && item.remaining_quantity !== 0) return false;
      if (
        ledgerFilter === 'LOW' &&
        (!item.low_stock_alert || item.remaining_quantity === 0)
      ) {
        return false;
      }
      if (ledgerFilter === 'OK' && item.low_stock_alert) return false;
      if (!q) return true;
      return (
        item.item_name.toLowerCase().includes(q) ||
        (item.variant ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, ledgerSearch, ledgerFilter]);

  const volunteerData = useMemo(() => {
    const myDelivered = distributions.filter(
      (d) =>
        d.distributed_by_uid === currentUser.uid && d.status === 'DELIVERED',
    ).length;
    const myPending = distributions.filter(
      (d) => d.distributed_by_uid === currentUser.uid && d.status === 'PENDING',
    ).length;

    const servedIds = new Set(
      distributions
        .filter((d) => d.status === 'DELIVERED')
        .map((d) => d.recipient_id),
    );
    const participants = recipients.filter((r) => r.role === 'PARTICIPANT');
    const servedParticipants = participants.filter((r) =>
      servedIds.has(r.id),
    ).length;

    const dignitaries = recipients.filter(
      (r) => r.role === 'JUDGE' || r.role === 'GUEST',
    );
    const servedDignitaries = dignitaries.filter((r) =>
      servedIds.has(r.id),
    ).length;

    const total = Math.max(1, stats.inventory.total_stock);
    const delivered = stats.inventory.total_distributed;
    const pending = Math.min(
      stats.pending_distributions_count,
      stats.inventory.total_remaining,
    );
    const remaining = Math.max(0, stats.inventory.total_remaining - pending);

    const radius = 42;
    const circumference = 2 * Math.PI * radius;
    const deliveredLen = (delivered / total) * circumference;
    const pendingLen = (pending / total) * circumference;
    const remainingLen = Math.max(0, circumference - deliveredLen - pendingLen);

    return {
      myDelivered,
      myPending,
      totalParticipants: participants.length,
      servedParticipants,
      totalDignitaries: dignitaries.length,
      servedDignitaries,
      delivered,
      pending,
      remaining,
      radius,
      circumference,
      deliveredLen,
      pendingLen,
      remainingLen,
    };
  }, [distributions, recipients, currentUser.uid, stats]);

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Operations &amp; Stock Overview
            </h1>
            {!isAdmin && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                <Lock className="h-3.5 w-3.5 text-slate-400" />
                Read-Only Volunteer View
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {isAdmin
              ? 'Real-time Firestore inventory, size-wise apparel reserves, prize payouts, and volunteer throughput.'
              : 'Live stock levels, T-shirt size availability, and desk progress. Editing is restricted to Admins.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <PackageCheck className="h-3.5 w-3.5" />
            Open QR Desk
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dignitary')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Gift className="h-3.5 w-3.5 text-teal-700" />
            Teacher &amp; Judge Kits
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">
              Gifts Distributed
            </p>
            <PackageCheck className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.inventory.total_distributed}
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-1.5 bg-teal-700 transition-all"
              style={{ width: `${Math.min(100, distPct)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-600 tabular-nums">
            {distPct}% of {stats.inventory.total_stock} total ·{' '}
            {stats.inventory.total_remaining} left
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">
              Low Stock Alerts
            </p>
            <AlertTriangle
              className={`h-4 w-4 ${
                stats.inventory.low_stock_count > 0
                  ? 'text-amber-600'
                  : 'text-emerald-600'
              }`}
            />
          </div>
          <p
            className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${
              stats.inventory.low_stock_count > 0
                ? 'text-amber-700'
                : 'text-emerald-700'
            }`}
          >
            {stats.inventory.low_stock_count}
          </p>
          <p className="mt-2 text-xs text-slate-600">
            Items with fewer than 10 units remaining
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Prize Handover</p>
            <Award className="h-4 w-4 text-slate-500" />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.prizes.handed_over_count}/{stats.prizes.total_prizes}
          </p>
          <p className="mt-2 text-xs text-slate-600 tabular-nums">
            BDT {Number(stats.prizes.total_prize_money).toLocaleString()} pool ·{' '}
            {stats.prizes.pending_count} pending
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">
              Pending Partial Items
            </p>
            <Clock className="h-4 w-4 text-slate-500" />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.pending_distributions_count}
          </p>
          <p className="mt-2 text-xs text-slate-600 tabular-nums">
            Across {stats.recipients_count} registered recipients
          </p>
        </div>
      </div>

      {/* Low-Stock Alert Strip */}
      {stats.inventory.low_stock_items.length > 0 && (
        <section className="rounded-xl border border-amber-300 bg-amber-50/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
              <h2 className="text-sm font-semibold text-amber-950">
                Low Stock Alert (&lt; 10 Units Remaining)
              </h2>
            </div>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-900 underline underline-offset-4 hover:text-amber-950 whitespace-nowrap shrink-0"
              >
                Restock in Inventory
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <span className="text-xs font-medium text-amber-900">
                Notify an Admin to restock depleted items
              </span>
            )}
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {stats.inventory.low_stock_items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-amber-200 bg-white px-3.5 py-2.5 text-sm"
              >
                <span className="truncate pr-2 font-medium text-slate-900">
                  {item.item_name}
                  {item.variant ? ` (${item.variant})` : ''}
                </span>
                <span
                  className={`shrink-0 font-mono text-xs font-semibold tabular-nums ${
                    item.remaining_quantity === 0
                      ? 'text-red-700'
                      : 'text-amber-700'
                  }`}
                >
                  {item.remaining_quantity === 0
                    ? '0 (Out)'
                    : `${item.remaining_quantity} left`}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Two-Column Grid: Size-Wise T-Shirt Stock + Staff Leaderboard */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Size-Wise T-Shirt Stock
              </h2>
              <p className="text-xs text-slate-500">
                Live apparel counts auto-matched during Participant QR scans
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
              >
                Manage Stock
              </button>
            )}
          </div>

          <div className="mt-5 space-y-4">
            {stats.tshirt_size_stock.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No T-shirt inventory items recorded yet.
              </p>
            ) : (
              stats.tshirt_size_stock.map((row) => {
                const pct =
                  row.total_quantity > 0
                    ? Math.round(
                        (row.distributed_quantity / row.total_quantity) * 100,
                      )
                    : 0;
                return (
                  <div key={row.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-900">
                          Size {row.variant}
                        </span>
                        {row.low_stock_alert && (
                          <span className="text-xs font-medium text-red-700">
                            ·{' '}
                            {row.remaining_quantity === 0
                              ? 'Out of stock'
                              : 'Low stock'}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs text-slate-600 tabular-nums">
                        {row.distributed_quantity} / {row.total_quantity} issued (
                        {row.remaining_quantity} left)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-2 transition-all ${
                          row.remaining_quantity === 0
                            ? 'bg-red-600'
                            : row.low_stock_alert
                              ? 'bg-amber-600'
                              : 'bg-teal-700'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          {isAdmin ? (
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Staff Distribution Leaderboard
                  </h2>
                  <p className="text-xs text-slate-500">
                    Delivered items verified per staff account
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('logs')}
                  className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
                >
                  Audit Log
                </button>
              </div>

              {stats.volunteer_leaderboard.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  No completed handovers recorded yet.
                </div>
              ) : (
                <table className="mt-4 w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2">Rank</th>
                      <th className="py-2">Staff</th>
                      <th className="py-2 text-right">Delivered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stats.volunteer_leaderboard.map((v, idx) => (
                      <tr key={v.uid} className="h-10">
                        <td className="py-2 font-mono text-xs text-slate-500 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </td>
                        <td className="py-2 font-medium text-slate-900">
                          {v.name}
                        </td>
                        <td className="py-2 text-right font-mono font-semibold text-teal-700 tabular-nums">
                          {v.delivered_count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Volunteer Activity Overview
                  </h2>
                  <p className="text-xs text-slate-500">
                    Graphical stock &amp; desk distribution summary for {currentUser.full_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('logs')}
                  className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
                >
                  Audit Log
                </button>
              </div>

              {/* SVG Donut Chart + Live Stock Legend */}
              <div className="mt-5 flex flex-wrap items-center gap-6">
                <div className="relative h-28 w-28 shrink-0">
                  <svg
                    viewBox="0 0 112 112"
                    className="h-28 w-28 -rotate-90"
                    aria-label="Gift distribution chart"
                  >
                    <circle
                      cx="56"
                      cy="56"
                      r={volunteerData.radius}
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="12"
                    />
                    {volunteerData.pendingLen > 0 && (
                      <circle
                        cx="56"
                        cy="56"
                        r={volunteerData.radius}
                        fill="none"
                        stroke="#d97706"
                        strokeWidth="12"
                        strokeDasharray={`${volunteerData.pendingLen} ${volunteerData.circumference}`}
                        strokeDashoffset={-volunteerData.deliveredLen}
                      />
                    )}
                    {volunteerData.deliveredLen > 0 && (
                      <circle
                        cx="56"
                        cy="56"
                        r={volunteerData.radius}
                        fill="none"
                        stroke="#0f766e"
                        strokeWidth="12"
                        strokeDasharray={`${volunteerData.deliveredLen} ${volunteerData.circumference}`}
                        strokeDashoffset={0}
                      />
                    )}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      {distPct}%
                    </span>
                    <span className="text-[11px] text-slate-500">Issued</span>
                  </div>
                </div>

                <div className="min-w-0 flex-1 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-slate-700">
                      <span className="h-2.5 w-2.5 rounded-xs bg-teal-700" />
                      Delivered Items
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {volunteerData.delivered}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-slate-700">
                      <span className="h-2.5 w-2.5 rounded-xs bg-amber-600" />
                      Pending Fulfillment
                    </span>
                    <span className="font-mono font-semibold text-amber-700 tabular-nums">
                      {volunteerData.pending}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-slate-700">
                      <span className="h-2.5 w-2.5 rounded-xs bg-slate-200" />
                      Available Stock
                    </span>
                    <span className="font-mono font-semibold text-slate-700 tabular-nums">
                      {volunteerData.remaining}
                    </span>
                  </div>
                </div>
              </div>

              {/* Volunteer Desk & Personal Activity Bars */}
              <div className="mt-6 space-y-3.5 border-t border-slate-100 pt-5">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      My Handovers Recorded
                    </span>
                    <span className="font-mono font-semibold text-teal-700 tabular-nums">
                      {volunteerData.myDelivered} delivered ·{' '}
                      {volunteerData.myPending} pending
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-2 bg-teal-700 transition-all"
                      style={{
                        width: `${
                          volunteerData.myDelivered + volunteerData.myPending > 0
                            ? Math.round(
                                (volunteerData.myDelivered /
                                  (volunteerData.myDelivered +
                                    volunteerData.myPending)) *
                                  100,
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      Participants Served (QR Desk)
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {volunteerData.servedParticipants} /{' '}
                      {volunteerData.totalParticipants}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-2 bg-slate-800 transition-all"
                      style={{
                        width: `${
                          volunteerData.totalParticipants > 0
                            ? Math.round(
                                (volunteerData.servedParticipants /
                                  volunteerData.totalParticipants) *
                                  100,
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      Teachers &amp; Judges Served
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {volunteerData.servedDignitaries} /{' '}
                      {volunteerData.totalDignitaries}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-2 bg-teal-600 transition-all"
                      style={{
                        width: `${
                          volunteerData.totalDignitaries > 0
                            ? Math.round(
                                (volunteerData.servedDignitaries /
                                  volunteerData.totalDignitaries) *
                                  100,
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
            >
              <PackageCheck className="h-3.5 w-3.5" />
              Open QR Desk
            </button>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => onNavigate('prizes')}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Award className="h-3.5 w-3.5" />
                Prize Payouts
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('dignitary')}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Gift className="h-3.5 w-3.5 text-teal-700" />
                Teacher &amp; Judge Kits
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Full Inventory Summary Table (Read-Only Stock Lookup) */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              All Gift Items Stock Ledger
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              Showing {filteredItems.length} of {items.length} tracked items
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Quick search item or size..."
                className="w-52 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-teal-700 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              {(
                [
                  ['ALL', 'All'],
                  ['OK', 'In Stock'],
                  ['LOW', 'Low'],
                  ['OUT', 'Out'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLedgerFilter(key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    ledgerFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-6 py-3">Item Name</th>
                <th className="px-6 py-3">Variant</th>
                <th className="px-6 py-3 text-right">Total</th>
                <th className="px-6 py-3 text-right">Distributed</th>
                <th className="px-6 py-3 text-right">Remaining</th>
                <th className="px-6 py-3">Stock State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-sm text-slate-500"
                  >
                    No inventory items match your search or filter.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id} className="h-11 hover:bg-slate-50/80">
                    <td className="px-6 py-2.5 font-medium text-slate-900">
                      {item.item_name}
                    </td>
                    <td className="px-6 py-2.5 font-mono text-xs text-slate-600">
                      {item.variant || 'N/A'}
                    </td>
                    <td className="px-6 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                      {item.total_quantity}
                    </td>
                    <td className="px-6 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                      {item.distributed_quantity}
                    </td>
                    <td className="px-6 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {item.remaining_quantity}
                    </td>
                    <td className="px-6 py-2.5 text-xs">
                      {item.remaining_quantity === 0 ? (
                        <span className="font-medium text-red-700">
                          Out of Stock
                        </span>
                      ) : item.low_stock_alert ? (
                        <span className="font-medium text-amber-700">
                          Low Stock (&lt; 10)
                        </span>
                      ) : (
                        <span className="font-medium text-emerald-700">
                          In Stock
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
