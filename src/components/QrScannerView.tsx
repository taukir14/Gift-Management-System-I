import { useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  QrCode,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  lookupParticipantByQrHash,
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
import { QrBadge } from './QrBadge';

interface QrScannerViewProps {
  recipients: Recipient[];
  kits: GiftKit[];
  giftItems: GiftItem[];
  kitItems: KitItem[];
  distributions: GiftDistribution[];
  currentUser: AuthUser;
  onSwitchToDignitaryDesk?: () => void;
}

export function QrScannerView({
  recipients,
  kits,
  giftItems,
  kitItems,
  distributions,
  currentUser,
  onSwitchToDignitaryDesk,
}: QrScannerViewProps) {
  const participantRecipients = recipients.filter(
    (r) => r.role === 'PARTICIPANT',
  );
  const [qrInput, setQrInput] = useState('');
  const [selectedRecipientId, setSelectedRecipientId] = useState<string | null>(
    null,
  );
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [submitStatus, setSubmitStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [selections, setSelections] = useState<
    Record<string, 'deliver' | 'pending' | 'skip'>
  >({});

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const selectedRecipient = useMemo(
    () => recipients.find((r) => r.id === selectedRecipientId) ?? null,
    [recipients, selectedRecipientId],
  );

  const scanResult = useMemo(() => {
    if (!selectedRecipient) return null;
    return resolveRecipientKit(
      selectedRecipient,
      kits,
      giftItems,
      distributions,
    );
  }, [selectedRecipient, kits, giftItems, distributions]);

  const initSelectionsForRecipient = (rec: Recipient) => {
    const resolved = resolveRecipientKit(rec, kits, giftItems, distributions);
    const initial: Record<string, 'deliver' | 'pending' | 'skip'> = {};
    for (const item of resolved.items) {
      if (item.distribution_status === 'DELIVERED') continue;
      initial[item.gift_item_id] =
        item.remaining_quantity < item.quantity_per_kit ? 'pending' : 'deliver';
    }
    setSelections(initial);
  };

  const performScan = async (hash: string) => {
    const cleaned = hash.trim();
    if (!cleaned) return;
    setQrInput(cleaned);
    setScanLoading(true);
    setScanError(null);
    setSubmitStatus(null);
    try {
      const rec = await lookupParticipantByQrHash(cleaned);
      setSelectedRecipientId(rec.id);
      initSelectionsForRecipient(rec);
    } catch (err) {
      setSelectedRecipientId(null);
      setScanError(
        err instanceof Error ? err.message : 'Unable to verify QR code.',
      );
    } finally {
      setScanLoading(false);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API is unavailable in this browser context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.play().catch(() => undefined);

        const tick = () => {
          if (!videoRef.current || !canvasRef.current || !streamRef.current) {
            return;
          }
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v.readyState === v.HAVE_ENOUGH_DATA) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext('2d');
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imgData = ctx.getImageData(0, 0, c.width, c.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height);
              if (code?.data) {
                stopCamera();
                performScan(code.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }, 60);
    } catch {
      setCameraError(
        'Camera permission denied or no camera device detected. Use the QR Hash lookup or clickable passes below.',
      );
      stopCamera();
    }
  };

  const handleHandoverSubmit = async () => {
    if (!scanResult) return;
    const delivered_item_ids: string[] = [];
    const pending_item_ids: string[] = [];

    for (const item of scanResult.items) {
      if (item.distribution_status === 'DELIVERED') continue;
      const choice = selections[item.gift_item_id];
      if (choice === 'deliver') delivered_item_ids.push(item.gift_item_id);
      if (choice === 'pending') pending_item_ids.push(item.gift_item_id);
    }

    if (delivered_item_ids.length === 0 && pending_item_ids.length === 0) {
      setSubmitStatus({
        type: 'error',
        message: 'Select at least one item to Deliver or mark Pending.',
      });
      return;
    }

    setSubmitting(true);
    setSubmitStatus(null);
    try {
      await submitHandoverAtomic({
        recipient: scanResult.recipient,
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
    scanResult?.items.filter((i) => i.distribution_status !== 'DELIVERED') ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Participant QR Verification &amp; Handover Desk
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Scan a participant QR pass to auto-resolve Welcome Kit items, match T-shirt size, and record full or partial delivery in Firestore.
          </p>
        </div>
        <button
          type="button"
          onClick={cameraActive ? stopCamera : startCamera}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            cameraActive
              ? 'border border-red-300 bg-red-50 text-red-800 hover:bg-red-100'
              : 'bg-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          {cameraActive ? (
            <>
              <CameraOff className="h-3.5 w-3.5" />
              Stop Camera Scanner
            </>
          ) : (
            <>
              <Camera className="h-3.5 w-3.5" />
              Start Live Camera Scan
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <section className="border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Scan or Enter QR Pass Hash
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                performScan(qrInput);
              }}
              className="mt-3 flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="e.g. BAUST-FEST-2026-P001-A9F2"
                  className="w-full border border-slate-300 bg-white py-2 pl-9 pr-3 font-mono text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={scanLoading || !qrInput.trim()}
                className="bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {scanLoading ? 'Checking...' : 'Verify Hash'}
              </button>
            </form>

            {cameraError && (
              <div className="mt-3 border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                {cameraError}
              </div>
            )}

            {cameraActive && (
              <div className="mt-4 overflow-hidden border border-slate-300 bg-slate-950">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-56 w-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />
                <p className="bg-slate-900 px-3 py-2 text-center text-xs text-slate-300">
                  Point camera at any BAUST Fest QR Pass below
                </p>
              </div>
            )}
          </section>

          <section className="border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Registered Participant Passes
              </h2>
              <span className="text-xs text-slate-500">Click any pass to scan</span>
            </div>
            <div className="mt-3 divide-y divide-slate-100 max-h-[430px] overflow-y-auto">
              {participantRecipients.map((rec) => {
                const isSelected = scanResult?.recipient.id === rec.id;
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => performScan(rec.qr_code_hash)}
                    className={`flex w-full items-center gap-3.5 py-3 px-2 text-left transition-colors hover:bg-slate-50 ${
                      isSelected ? 'bg-teal-50/70' : ''
                    }`}
                  >
                    <QrBadge value={rec.qr_code_hash} size={52} label={rec.full_name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {rec.full_name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-600">
                        {rec.role}
                        {rec.segment_name ? ` · ${rec.segment_name}` : ''}
                        {rec.team_name ? ` · ${rec.team_name}` : ''}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {rec.qr_code_hash} · Shirt: {rec.tshirt_size}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <div className="lg:col-span-7">
          {scanError && (
            <div className="border border-red-200 bg-red-50 p-6 text-sm text-red-800">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="h-4 w-4" />
                QR Verification Blocked
              </div>
              <p className="mt-1">{scanError}</p>
              {onSwitchToDignitaryDesk &&
                scanError.includes('Teacher & Judge Gift Desk') && (
                  <button
                    type="button"
                    onClick={onSwitchToDignitaryDesk}
                    className="mt-3 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Open Teacher &amp; Judge Gift Desk
                  </button>
                )}
            </div>
          )}

          {!scanResult && !scanError && (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center border border-dashed border-slate-300 bg-white p-10 text-center">
              <QrCode className="h-10 w-10 text-slate-300" />
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Awaiting QR Pass Scan
              </h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Select a participant pass on the left, enter a hash, or start the live camera scanner to verify kit eligibility and record a handover.
              </p>
            </div>
          )}

          {scanResult && (
            <div className="border border-slate-200 bg-white">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 p-6">
                <div className="flex items-start gap-4">
                  <QrBadge
                    value={scanResult.recipient.qr_code_hash}
                    size={72}
                    label={scanResult.recipient.full_name}
                  />
                  <div>
                    <p className="text-xs font-medium text-teal-700">
                      {scanResult.recipient.role}
                      {scanResult.recipient.segment_name
                        ? ` · ${scanResult.recipient.segment_name}`
                        : ''}
                    </p>
                    <h2 className="mt-0.5 text-xl font-semibold text-slate-900">
                      {scanResult.recipient.full_name}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">
                      {scanResult.recipient.team_name
                        ? `Team: ${scanResult.recipient.team_name} · `
                        : ''}
                      Phone: {scanResult.recipient.phone} · Kit:{' '}
                      <span className="font-medium text-slate-900">
                        {scanResult.assigned_kit?.kit_name ?? 'No kit assigned'}
                      </span>
                    </p>
                    <p className="mt-1 font-mono text-xs text-slate-500">
                      Hash: {scanResult.recipient.qr_code_hash}
                    </p>
                  </div>
                </div>

                <div className="border border-slate-300 bg-slate-50 px-3.5 py-2 text-right">
                  <span className="block text-[11px] font-medium text-slate-500">
                    T-Shirt Size
                  </span>
                  <span className="font-mono text-lg font-semibold text-slate-900">
                    {scanResult.recipient.tshirt_size}
                  </span>
                </div>
              </div>

              {scanResult.all_delivered && (
                <div className="flex items-start gap-3 border-b border-red-200 bg-red-50 px-6 py-4 text-sm text-red-900">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                  <div>
                    <p className="font-semibold">
                      Duplicate Handover Blocked — Full Kit Already Delivered
                    </p>
                    <p className="mt-0.5 text-xs text-red-800">
                      Firestore transaction &amp; deterministic distribution key prevent issuing any item twice to this participant.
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
                {scanResult.items.map((item) => {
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
                  Firestore transaction validates stock &amp; uniqueness atomically.
                </p>
                <button
                  type="button"
                  disabled={
                    submitting ||
                    scanResult.all_delivered ||
                    actionableItems.length === 0
                  }
                  onClick={handleHandoverSubmit}
                  className="bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {submitting ? 'Recording Handover...' : 'Confirm Atomic Handover'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
