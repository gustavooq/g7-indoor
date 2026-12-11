import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { DeviceConfig } from '../types/models';

interface Props {
  overlay: DeviceConfig['overlay'];
}

export function OverlayBar({ overlay }: Props) {
  const [now, setNow] = useState(() => new Date());
  const [shift, setShift] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const clockTimer = window.setInterval(() => setNow(new Date()), 10_000);
    // Subtle anti burn-in pixel shift every 10 minutes
    const shiftTimer = window.setInterval(() => {
      setShift({
        x: Math.floor(Math.random() * 9) - 4,
        y: Math.floor(Math.random() * 9) - 4,
      });
    }, 10 * 60 * 1000);
    return () => {
      window.clearInterval(clockTimer);
      window.clearInterval(shiftTimer);
    };
  }, []);

  if (!overlay.showClock && !(overlay.qrEnabled && overlay.qrUrl)) {
    return null;
  }

  const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });

  const posClass =
    overlay.position === 'bottom-left'
      ? 'bottom-5 left-6 flex-row-reverse'
      : overlay.position === 'top-right'
        ? 'top-5 right-6 items-start'
        : 'bottom-5 right-6 items-end';

  return (
    <div
      className={`fixed z-20 flex gap-4 pointer-events-none transition-transform duration-1000 ${posClass}`}
      style={{ transform: `translate(${shift.x}px, ${shift.y}px)` }}
    >
      {overlay.showClock && (
        <div className="bg-slate-950/75 backdrop-blur-md border border-white/10 rounded-2xl px-5 py-3 text-right shadow-xl">
          <div className="text-3xl font-bold tracking-tight text-white leading-none">{timeStr}</div>
          <div className="text-sm text-slate-300 capitalize mt-1">{dateStr}</div>
        </div>
      )}
      {overlay.qrEnabled && overlay.qrUrl && (
        <div className="bg-white rounded-2xl p-2.5 shadow-xl flex flex-col items-center">
          <QRCodeSVG value={overlay.qrUrl} size={76} />
          {overlay.qrLabel && (
            <span className="text-[11px] font-semibold text-slate-900 mt-1 max-w-[84px] truncate">
              {overlay.qrLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
