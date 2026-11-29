import { useState } from 'react';
import { CheckCircle2, Clock, Search } from 'lucide-react';
import { submitHandoverAtomic } from '../lib/firestoreService';
import type {
  AuthUser,
  GiftDistribution,
  GiftKit,
  KitItem,
  Recipient,
} from '../types/fest';

interface DistributionLogViewProps {
  distributions: GiftDistribution[];
  recipients: Recipient[];
  kits: GiftKit[];
  kitItems: KitItem[];
  currentUser: AuthUser;
}

export function DistributionLogView({
  distributions,
  recipients,
  kits,
  kitItems,
  currentUser,
}: DistributionLogViewProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DELIVERED' | 'PENDING'>('ALL');
  const [search, setSearch] = useState('');
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const filtered = distributions.filter((d) => {
    if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        d.recipient_name.toLowerCase().includes(q) ||
        d.gift_item_name.toLowerCase().includes(q) ||
        (d.distributed_by_name ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const completePending = async (d: GiftDistribution) => {
    setActionMsg(null);
    const recipient = recipients.find((r) => r.id === d.recipient_id);
    if (!recipient) {
      setActionMsg({
        type: 'err',
        text: `Recipient record for ${d.recipient_name} could not be resolved.`,
      });
      return;
    }

    try {
      await submitHandoverAtomic({
        recipient,
        delivered_item_ids: [d.gift_item_id],
        pending_item_ids: [],
        kitItems,
        kits,
        currentUser,
      });
      setActionMsg({
        type: 'ok',
        text: `Completed pending delivery of ${d.gift_item_name} for ${d.recipient_name}.`,
      });
    } catch (err) {
      setActionMsg({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to complete pending item.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Distribution Audit Log
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time Firestore handover records enforcing unique delivered constraints and pending item resolution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter recipient or item..."
              className="w-56 border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1 border border-slate-200 bg-slate-100 p-1">
            {(['ALL', 'DELIVERED', 'PENDING'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 text-xs font-medium whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {actionMsg && (
        <div
          className={`border px-4 py-3 text-sm ${
            actionMsg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      <div className="overflow-x-auto border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <th className="px-5 py-3">Timestamp</th>
              <th className="px-5 py-3">Recipient</th>
              <th className="px-5 py-3">Gift Item</th>
              <th className="px-5 py-3">Staff Member</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Resolution</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                  No distribution records match your filter.
                </td>
              </tr>
            ) : (
              filtered.map((d) => (
                <tr key={d.id} className="h-12 hover:bg-slate-50/70">
                  <td className="px-5 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                    {new Date(d.distributed_at).toLocaleString()}
                  </td>
                  <td className="px-5 py-2.5 font-medium text-slate-900">
                    {d.recipient_name}
                  </td>
                  <td className="px-5 py-2.5 text-slate-700">
                    {d.gift_item_name}
                    {d.gift_item_variant ? ` (${d.gift_item_variant})` : ''}
                  </td>
                  <td className="px-5 py-2.5 text-xs text-slate-600">
                    {d.distributed_by_name ?? 'System'}
                  </td>
                  <td className="px-5 py-2.5 text-xs">
                    {d.status === 'DELIVERED' ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        DELIVERED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                        <Clock className="h-3.5 w-3.5" />
                        PENDING
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    {d.status === 'PENDING' ? (
                      <button
                        type="button"
                        onClick={() => completePending(d)}
                        className="bg-teal-700 px-3 py-1 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
                      >
                        Deliver Now
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Locked</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
