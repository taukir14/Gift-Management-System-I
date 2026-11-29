import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Gift,
  Search,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import {
  resolveRecipientKit,
  submitHandoverAtomic,
} from '../lib/firestoreService';
import type {
  AuthUser,
  GiftDistribution,
  GiftItem,
  GiftKit,
  KitItem,
  Recipient,
} from '../types/fest';

interface DignitaryGiftViewProps {
  recipients: Recipient[];
  kits: GiftKit[];
  giftItems: GiftItem[];
  kitItems: KitItem[];
  distributions: GiftDistribution[];
  currentUser: AuthUser;
}

export function DignitaryGiftView({
  recipients,
  kits,
  giftItems,
  kitItems,
  distributions,
  currentUser,
}: DignitaryGiftViewProps) {
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'JUDGE' | 'GUEST'>('ALL');
  const [search, setSearch] = useState('');
  const [selectedRecipientId, setSelectedRecipientId] = useState<string | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [selections, setSelections] = useState<
    Record<string, 'deliver' | 'pending' | 'skip'>
  >({});

  const dignitaries = recipients.filter(
    (r) => r.role === 'JUDGE' || r.role === 'GUEST',
  );

  const filteredDignitaries = dignitaries.filter((r) => {
    if (roleFilter !== 'ALL' && r.role !== roleFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        r.full_name.toLowerCase().includes(q) ||
        (r.segment_name ?? '').toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const selectedRecipient = useMemo(
    () => dignitaries.find((r) => r.id === selectedRecipientId) ?? null,
    [dignitaries, selectedRecipientId],
  );

  const selectedResult = useMemo(() => {
    if (!selectedRecipient) return null;
    return resolveRecipientKit(
      selectedRecipient,
      kits,
      giftItems,
      distributions,
    );
  }, [selectedRecipient, kits, giftItems, distributions]);

  const selectRecipient = (recipient: Recipient) => {
    setSelectedRecipientId(recipient.id);
    setSubmitStatus(null);
    const res = resolveRecipientKit(recipient, kits, giftItems, distributions);
    const initial: Record<string, 'deliver' | 'pending' | 'skip'> = {};
    for (const item of res.items) {
      if (item.distribution_status === 'DELIVERED') continue;
      initial[item.gift_item_id] =
        item.remaining_quantity < item.quantity_per_kit ? 'pending' : 'deliver';
    }
    setSelections(initial);
  };

  const handleHandoverSubmit = async () => {
    if (!selectedResult) return;
    const delivered_item_ids: string[] = [];
    const pending_item_ids: string[] = [];

    for (const item of selectedResult.items) {
      if (item.distribution_status === 'DELIVERED') continue;
      const choice = selections[item.gift_item_id];
      if (choice === 'deliver') delivered_item_ids.push(item.gift_item_id);
      if (choice === 'pending') pending_item_ids.push(item.gift_item_id);
    }

    if (delivered_item_ids.length === 0 && pending_item_ids.length === 0) {
      setSubmitStatus({
        type: 'error',
        message: 'Select at least one gift item to Deliver or mark Pending.',
      });
      return;
    }

    setSubmitting(true);
    setSubmitStatus(null);
    try {
      await submitHandoverAtomic({
        recipient: selectedResult.recipient,
        delivered_item_ids,
        pending_item_ids,
        kitItems,
        kits,
        currentUser,
      });
      setSubmitStatus({
        type: 'success',
        message: `Handover committed to Firestore (${delivered_item_ids.length} delivered, ${pending_item_ids.length} pending).`,
      });
    } catch (err) {
      setSubmitStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Handover failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const actionableItems =
    selectedResult?.items.filter((i) => i.distribution_status !== 'DELIVERED') ??
    [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Teacher &amp; Judge Gift &amp; Kit Desk
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Direct gift and honor-kit handover for Teachers, Faculty Guests, and Contest Judges—synced live with Firestore.
          </p>
        </div>

        <div className="flex items-center gap-1 border border-slate-200 bg-slate-100 p-1">
          {(
            [
              ['ALL', 'All Teachers & Judges'],
              ['GUEST', 'Teachers / Guests'],
              ['JUDGE', 'Judges'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRoleFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                roleFilter === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Teachers, Faculty &amp; Judges Roster
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {filteredDignitaries.length} listed
            </span>
          </div>

          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search teacher or judge name..."
              className="w-full border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="mt-3 divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
            {filteredDignitaries.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No teachers or judges match your search.
              </p>
            ) : (
              filteredDignitaries.map((person) => {
                const isSelected = selectedResult?.recipient.id === person.id;
                return (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => selectRecipient(person)}
                    className={`flex w-full items-center justify-between gap-3 py-3.5 px-2.5 text-left transition-colors hover:bg-slate-50 ${
                      isSelected ? 'bg-teal-50/70' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {person.full_name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-600">
                        {person.role === 'GUEST' ? 'Teacher / Guest' : 'Judge'}
                        {person.segment_name ? ` · ${person.segment_name}` : ''}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {person.phone}
                      </p>
                    </div>
                    <UserCheck className="h-4 w-4 shrink-0 text-slate-400" />
                  </button>
                );
              })
            )}
          </div>
        </section>

        <div className="lg:col-span-7">
          {!selectedResult && (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center border border-dashed border-slate-300 bg-white p-10 text-center">
              <Gift className="h-10 w-10 text-slate-300" />
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Select a Teacher or Judge
              </h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Choose a faculty member, guest, or judge from the roster to verify their appreciation kit and issue items directly without scanning a QR pass.
              </p>
            </div>
          )}

          {selectedResult && (
            <div className="border border-slate-200 bg-white">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 p-6">
                <div>
                  <p className="text-xs font-medium text-teal-700">
                    {selectedResult.recipient.role === 'GUEST'
                      ? 'Teacher / Guest'
                      : 'Judge'}
                    {selectedResult.recipient.segment_name
                      ? ` · ${selectedResult.recipient.segment_name}`
                      : ''}
                  </p>
                  <h2 className="mt-0.5 text-xl font-semibold text-slate-900">
                    {selectedResult.recipient.full_name}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Phone: {selectedResult.recipient.phone} · Assigned Kit:{' '}
                    <span className="font-medium text-slate-900">
                      {selectedResult.assigned_kit?.kit_name ?? 'No kit assigned'}
                    </span>
                  </p>
                </div>

                <div className="border border-slate-300 bg-slate-50 px-3.5 py-2 text-right">
                  <span className="block text-[11px] font-medium text-slate-500">
                    Handover Mode
                  </span>
                  <span className="text-xs font-semibold text-slate-900">
                    Direct Desk (No QR)
                  </span>
                </div>
              </div>

              {selectedResult.all_delivered && (
                <div className="flex items-start gap-3 border-b border-emerald-200 bg-emerald-50 px-6 py-4 text-sm text-emerald-900">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div>
                    <p className="font-semibold">
                      Full Appreciation Kit Already Delivered
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-800">
                      All gift items in this kit have been handed over and locked against duplicate delivery.
                    </p>
                  </div>
                </div>
              )}

              {submitStatus && (
                <div
                  className={`flex items-start gap-2.5 border-b px-6 py-3.5 text-sm ${
                    submitStatus.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-red-200 bg-red-50 text-red-900'
                  }`}
                >
                  {submitStatus.type === 'success' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                  )}
                  <span>{submitStatus.message}</span>
                </div>
              )}

              <div className="divide-y divide-slate-100">
                {selectedResult.items.map((item) => {
                  const isDelivered = item.distribution_status === 'DELIVERED';
                  const isPending = item.distribution_status === 'PENDING';
                  const outOfStock = item.remaining_quantity < item.quantity_per_kit;
                  const choice = selections[item.gift_item_id] ?? 'skip';

                  return (
                    <div
                      key={item.gift_item_id}
                      className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900">
                            {item.item_name}
                          </span>
                          {item.variant && (
                            <span className="font-mono text-xs text-slate-500">
                              ({item.variant})
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-600 tabular-nums">
                          {isDelivered ? (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Delivered by {item.distributed_by ?? 'staff'}
                            </span>
                          ) : (
                            <>
                              {isPending && (
                                <span className="mr-2 inline-flex items-center gap-1 font-medium text-amber-700">
                                  <Clock className="h-3.5 w-3.5" />
                                  Currently Pending ·
                                </span>
                              )}
                              <span
                                className={
                                  outOfStock
                                    ? 'font-semibold text-red-700'
                                    : item.low_stock_alert
                                      ? 'font-medium text-amber-700'
                                      : 'text-slate-600'
                                }
                              >
                                {outOfStock
                                  ? '0 remaining (Out of Stock — Mark Pending)'
                                  : `${item.remaining_quantity} remaining in stock`}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      {!isDelivered && (
                        <div className="flex items-center gap-1 border border-slate-200 bg-slate-50 p-1">
                          <button
                            type="button"
                            disabled={outOfStock}
                            onClick={() =>
                              setSelections((prev) => ({
                                ...prev,
                                [item.gift_item_id]: 'deliver',
                              }))
                            }
                            className={`px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                              choice === 'deliver'
                                ? 'bg-teal-700 text-white'
                                : 'text-slate-700 hover:bg-white disabled:opacity-40'
                            }`}
                          >
                            Deliver
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSelections((prev) => ({
                                ...prev,
                                [item.gift_item_id]: 'pending',
                              }))
                            }
                            className={`px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                              choice === 'pending'
                                ? 'bg-amber-600 text-white'
                                : 'text-slate-700 hover:bg-white'
                            }`}
                          >
                            Mark Pending
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSelections((prev) => ({
                                ...prev,
                                [item.gift_item_id]: 'skip',
                              }))
                            }
                            className={`px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                              choice === 'skip'
                                ? 'bg-slate-800 text-white'
                                : 'text-slate-600 hover:bg-white'
                            }`}
                          >
                            Skip
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-slate-50 px-6 py-4">
                <p className="text-xs text-slate-600">
                  Firestore transaction deducts inventory and prevents duplicate handovers.
                </p>
                <button
                  type="button"
                  disabled={
                    submitting ||
                    selectedResult.all_delivered ||
                    actionableItems.length === 0
                  }
                  onClick={handleHandoverSubmit}
                  className="bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {submitting
                    ? 'Recording Handover...'
                    : 'Confirm Teacher / Judge Handover'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
