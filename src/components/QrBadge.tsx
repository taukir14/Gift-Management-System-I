import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrBadgeProps {
  value: string;
  size?: number;
  label?: string;
}

export function QrBadge({ value, size = 112, label }: QrBadgeProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center border border-slate-200 bg-slate-100 text-xs text-slate-500"
      >
        QR
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={label ? `QR code for ${label}` : `QR code ${value}`}
      width={size}
      height={size}
      className="block border border-slate-200 bg-white p-1"
    />
  );
}
