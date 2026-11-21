import { AlertTriangle, ArrowUpRight, Award, PackageCheck, RefreshCw } from 'lucide-react';
import type { DashboardStats, GiftItem } from '../types/fest';

interface AdminDashboardViewProps {
  stats: DashboardStats | null;
  items: GiftItem[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onNavigate: (tab: 'scanner' | 'inventory' | 'prizes' | 'logs') => void;
}

export function AdminDashboardView({
  stats,
  items,
  loading,
  error,
  onRefresh,
  onNavigate,
}: AdminDashboardViewProps) {
  if (error) {
    return (
      <div className="border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        <p className="font-semibold">Unable to load Admin Analytics</p>
        <p className="mt-1 text-red-700">{error}</p>
        <button
          onClick={onRefresh}
          className="mt-4 inline-flex items-center gap-2 border border-red-300 bg-white px-4 py-2 text-xs font-medium text-red-800 hover:bg-red-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  if (loading && !stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 border border-slate-200 bg-white p-5">
              <div className="h-3 w-24 bg-slate-200" />
              <div className="mt-4 h-7 w-16 bg-slate-200" />
              <div className="mt-2 h-3 w-32 bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!stats) return null;

  const distPct =
    stats.inventory.total_stock > 0
      ? Math.round(
          (stats.inventory.total_distributed / stats.inventory.total_stock) * 100,
        )
      : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Operations & Stock Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time gift inventory, size-wise apparel reserves, prize payouts, and volunteer throughput.
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-2 border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Metrics
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Gifts Distributed</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.inventory.total_distributed}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            {distPct}% of {stats.inventory.total_stock} total stock · {stats.inventory.total_remaining} left
          </p>
        </div>

        <div className="border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Low Stock Alerts</p>
          <p
            className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${
              stats.inventory.low_stock_count > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {stats.inventory.low_stock_count}
          </p>
          <p className="mt-1.5 text-xs text-slate-600">
            Items below 10 units remaining
          </p>
        </div>

        <div className="border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Prize Handover</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.prizes.handed_over_count}/{stats.prizes.total_prizes}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            BDT {Number(stats.prizes.total_prize_money).toLocaleString()} total pool · {stats.prizes.pending_count} pending
          </p>
        </div>

        <div className="border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Pending Partial Items</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.pending_distributions_count}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            Across {stats.recipients_count} registered recipients
          </p>
        </div>
      </div>

      {/* Low-Stock Alert Table */}
      {stats.inventory.low_stock_items.length > 0 && (
        <section className="border border-amber-300 bg-amber-50/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
              <h2 className="text-sm font-semibold text-amber-950">
                Action Required: Low Stock Threshold (&lt; 10 Units Remaining)
              </h2>
            </div>
            <button
              onClick={() => onNavigate('inventory')}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-900 underline underline-offset-4 hover:text-amber-950 whitespace-nowrap shrink-0"
            >
              Restock in Inventory
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {stats.inventory.low_stock_items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between border border-amber-200 bg-white px-3.5 py-2.5 text-sm"
              >
                <span className="font-medium text-slate-900 truncate pr-2">
                  {item.item_name}
                  {item.variant ? ` (${item.variant})` : ''}
                </span>
                <span
                  className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                    item.remaining_quantity === 0 ? 'text-red-700' : 'text-amber-700'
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

      {/* Main Two-Column Grid: Size-Wise T-Shirt Stock + Volunteer Leaderboard */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Size-Wise T-Shirt Stock
              </h2>
              <p className="text-xs text-slate-500">
                Auto-matched against recipient `tshirt_size` during QR scan
              </p>
            </div>
            <button
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              Manage Stock
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {stats.tshirt_size_stock.map((row) => {
              const pct =
                row.total_quantity > 0
                  ? Math.round((row.distributed_quantity / row.total_quantity) * 100)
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
                          · {row.remaining_quantity === 0 ? 'Out of stock' : 'Low stock'}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      {row.distributed_quantity} / {row.total_quantity} issued ({row.remaining_quantity} left)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100">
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
            })}
          </div>
        </section>

        <section className="border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Volunteer Leaderboard
              </h2>
              <p className="text-xs text-slate-500">
                Delivered items verified per volunteer account
              </p>
            </div>
            <button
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
                  <th className="py-2">Volunteer</th>
                  <th className="py-2 text-right">Delivered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.volunteer_leaderboard.map((v, idx) => (
                  <tr key={v.distributed_by__id} className="h-10">
                    <td className="py-2 font-mono text-xs text-slate-500 tabular-nums">
                      0{idx + 1}
                    </td>
                    <td className="py-2 font-medium text-slate-900">
                      {v.distributed_by__username}
                    </td>
                    <td className="py-2 text-right font-mono font-semibold text-teal-700 tabular-nums">
                      {v.delivered_count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5">
            <button
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center justify-center gap-2 bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
            >
              <PackageCheck className="h-3.5 w-3.5" />
              Open QR Desk
            </button>
            <button
              onClick={() => onNavigate('prizes')}
              className="inline-flex items-center justify-center gap-2 border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Award className="h-3.5 w-3.5" />
              Prize Payouts
            </button>
          </div>
        </section>
      </div>

      {/* Full Inventory Summary Table */}
      <section className="border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            All Gift Items Stock Ledger
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {items.length} tracked SKUs
          </span>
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
              {items.map((item) => (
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
                        Nominal
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
