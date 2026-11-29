import { useState } from 'react';
import { Award, CheckCircle2, Clock, X } from 'lucide-react';
import { handoverPrizeAtomic } from '../lib/firestoreService';
import type { AuthUser, PaymentMethod, Prize, Recipient } from '../types/fest';

interface PrizeManagementViewProps {
  prizes: Prize[];
  recipients: Recipient[];
  currentUser: AuthUser;
}

export function PrizeManagementView({
  prizes,
  recipients,
  currentUser,
}: PrizeManagementViewProps) {
  const [segmentFilter, setSegmentFilter] = useState<string>('ALL');
  const [modalPrize, setModalPrize] = useState<Prize | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [receiptNo, setReceiptNo] = useState('');
  const [receiverId, setReceiverId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const segments = ['ALL', ...Array.from(new Set(prizes.map((p) => p.segment_name)))];
  const filtered =
    segmentFilter === 'ALL'
      ? prizes
      : prizes.filter((p) => p.segment_name === segmentFilter);

  const totalPool = prizes.reduce((sum, p) => sum + p.prize_money, 0);
  const disbursedTotal = prizes
    .filter((p) => p.is_handed_over)
    .reduce((sum, p) => sum + p.prize_money, 0);

  const openModal = (prize: Prize) => {
    setModalPrize(prize);
    setPaymentMethod(prize.payment_method || 'CASH');
    setReceiptNo('');
    setReceiverId('');
    setErrorMsg(null);
  };

  const handleConfirmHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalPrize) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const rep = recipients.find((r) => r.id === receiverId) ?? null;
      await handoverPrizeAtomic({
        prizeId: modalPrize.id,
        received_by_recipient_id: rep ? rep.id : null,
        received_by_name: rep ? rep.full_name : null,
        payment_method: paymentMethod,
        transaction_or_receipt_no: receiptNo.trim() || null,
        currentUser,
      });
      setModalPrize(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to record prize handover.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Prize &amp; Award Disbursement
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            Total Prize Pool: BDT {totalPool.toLocaleString()} · Disbursed: BDT{' '}
            {disbursedTotal.toLocaleString()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 border border-slate-200 bg-slate-100 p-1">
          {segments.map((seg) => (
            <button
              key={seg}
              type="button"
              onClick={() => setSegmentFilter(seg)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                segmentFilter === seg
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {seg === 'ALL' ? 'All Segments' : seg}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <th className="px-5 py-3">Segment &amp; Position</th>
              <th className="px-5 py-3">Winner Team / Individual</th>
              <th className="px-5 py-3 text-right">Prize Money</th>
              <th className="px-5 py-3">Crest</th>
              <th className="px-5 py-3">Disbursement Status</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((prize) => (
              <tr key={prize.id} className="h-14 hover:bg-slate-50/70">
                <td className="px-5 py-3">
                  <p className="font-medium text-slate-900">{prize.segment_name}</p>
                  <p className="text-xs text-slate-500">{prize.position}</p>
                </td>
                <td className="px-5 py-3 font-medium text-slate-900">
                  {prize.winner_team_or_name}
                  {prize.received_by_name && (
                    <span className="block text-xs font-normal text-slate-500">
                      Received by {prize.received_by_name}
                    </span>
                  )}
                </td>
                <td className="px-5 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                  BDT {prize.prize_money.toLocaleString()}
                </td>
                <td className="px-5 py-3 text-xs text-slate-600">
                  {prize.crest_included ? 'Included' : 'Money Only'}
                </td>
                <td className="px-5 py-3 text-xs">
                  {prize.is_handed_over ? (
                    <div className="space-y-0.5">
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Handed Over
                      </span>
                      <p className="font-mono text-[11px] text-slate-500">
                        {prize.payment_method}
                        {prize.transaction_or_receipt_no
                          ? ` · ${prize.transaction_or_receipt_no}`
                          : ''}
                      </p>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                      <Clock className="h-3.5 w-3.5" />
                      Pending Ceremony
                    </span>
                  )}
                </td>
                <td className="px-5 py-3 text-right">
                  {prize.is_handed_over ? (
                    <span className="font-mono text-xs text-slate-400">
                      Recorded by {prize.handed_over_by_name ?? 'Admin'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openModal(prize)}
                      className="inline-flex items-center gap-1.5 bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
                    >
                      <Award className="h-3.5 w-3.5" />
                      Record Handover
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalPrize && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-medium text-teal-700">
                  {modalPrize.segment_name} · {modalPrize.position}
                </p>
                <h2 className="mt-0.5 text-lg font-semibold text-slate-900">
                  {modalPrize.winner_team_or_name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalPrize(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmHandover} className="mt-5 space-y-4">
              <div className="border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                <span className="text-slate-600">Disbursement Amount: </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  BDT {modalPrize.prize_money.toLocaleString()}
                </span>
                {modalPrize.crest_included && (
                  <span className="text-slate-600"> + Winner Crest</span>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Received By (Registered Representative)
                </label>
                <select
                  value={receiverId}
                  onChange={(e) => setReceiverId(e.target.value)}
                  className="mt-1 w-full border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                >
                  <option value="">— Winner Representative (Optional) —</option>
                  {recipients.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.full_name} ({r.team_name || r.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className="mt-1 w-full border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                >
                  <option value="CASH">Cash Voucher</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="BKASH">bKash</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Transaction / Receipt Number
                  {paymentMethod !== 'CASH' && (
                    <span className="text-red-600"> *</span>
                  )}
                </label>
                <input
                  type="text"
                  required={paymentMethod !== 'CASH'}
                  value={receiptNo}
                  onChange={(e) => setReceiptNo(e.target.value)}
                  placeholder="e.g. BKX-90418273 or VOUCHER-104"
                  className="mt-1 w-full border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              {errorMsg && (
                <div className="border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalPrize(null)}
                  className="border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Confirm Prize Handover'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
