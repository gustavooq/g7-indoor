import { RefreshCw, Unlink, ShieldCheck, X } from 'lucide-react';

interface Props {
  deviceName: string;
  deviceId: string;
  freeStorageMB: number;
  cacheUsedMB: number;
  warnings: string[];
  overlayPermission: boolean;
  onSyncNow: () => void;
  onRequestOverlay: () => void;
  onUnpair: () => void;
  onClose: () => void;
}

export function HiddenMenu({
  deviceName,
  deviceId,
  freeStorageMB,
  cacheUsedMB,
  warnings,
  overlayPermission,
  onSyncNow,
  onRequestOverlay,
  onUnpair,
  onClose,
}: Props) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-8">
      <div className="bg-slate-900 border border-white/15 rounded-3xl p-8 max-w-lg w-full text-white shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold">{deviceName}</h2>
            <p className="text-xs text-slate-400 font-mono">{deviceId}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
          <div className="bg-white/5 rounded-xl p-4">
            <div className="text-slate-400">Cache usado</div>
            <div className="text-xl font-bold">{cacheUsedMB} MB</div>
          </div>
          <div className="bg-white/5 rounded-xl p-4">
            <div className="text-slate-400">Espaço livre</div>
            <div className="text-xl font-bold">{freeStorageMB || '—'} MB</div>
          </div>
        </div>

        {warnings.length > 0 && (
          <div className="bg-amber-500/10 border border-amber-400/30 rounded-xl p-3 mb-6 text-xs text-amber-200 space-y-1">
            {warnings.map((w, i) => (
              <div key={i}>• {w}</div>
            ))}
          </div>
        )}

        <div className="space-y-3">
          <button
            onClick={onSyncNow}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 font-semibold cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Sincronizar Agora
          </button>
          {!overlayPermission && (
            <button
              onClick={onRequestOverlay}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Permitir Início Automático (Sobrepor Apps)
            </button>
          )}
          <button
            onClick={onUnpair}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-rose-600/80 hover:bg-rose-600 font-semibold cursor-pointer"
          >
            <Unlink className="w-4 h-4" />
            Desvincular esta Tela
          </button>
        </div>
      </div>
    </div>
  );
}
