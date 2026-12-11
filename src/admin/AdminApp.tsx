import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import {
  Tv,
  Plus,
  Settings,
  LogOut,
  FileText,
  ArrowLeft,
  HardDrive,
  Copy,
  Check,
  AlertTriangle,
  X,
} from 'lucide-react';
import { auth, db } from '../lib/firebase';
import type { DeviceDoc, DeviceStatus } from '../types/models';
import { claimPairingCode } from '../services/pairing';
import { deleteDevice, saveDeviceConfig, subscribeOwnerDevices } from '../services/deviceConfig';
import { subscribeDeviceStatus } from '../services/presence';
import { LoginPage } from './LoginPage';
import { DeviceEditor } from './DeviceEditor';

function formatTime(ts?: number): string {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [devices, setDevices] = useState<DeviceDoc[]>([]);
  const [statuses, setStatuses] = useState<Record<string, DeviceStatus | null>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [driveApiKey, setDriveApiKey] = useState('');
  const [cloudinaryCloudName, setCloudinaryCloudName] = useState('');
  const [cloudinaryUploadPreset, setCloudinaryUploadPreset] = useState('');
  const [showPair, setShowPair] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [copiedLogs, setCopiedLogs] = useState(false);
  const [pairCode, setPairCode] = useState('');
  const [pairName, setPairName] = useState('');
  const [pairError, setPairError] = useState('');

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    return onAuthStateChanged(auth, (u) => {
      setUser(u && !u.isAnonymous ? u : null);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (!user || !db) return;
    getDoc(doc(db, 'users', user.uid)).then((snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setDriveApiKey((d.driveApiKey as string) || '');
        setCloudinaryCloudName((d.cloudinaryCloudName as string) || '');
        setCloudinaryUploadPreset((d.cloudinaryUploadPreset as string) || '');
      }
    });
    return subscribeOwnerDevices(user.uid, (list) => {
      setDevices(list);
    });
  }, [user?.uid]);

  useEffect(() => {
    const unsubs = devices.map((d) =>
      subscribeDeviceStatus(d.id, (st) => {
        setStatuses((prev) => ({ ...prev, [d.id]: st }));
      })
    );
    return () => unsubs.forEach((u) => u());
  }, [devices.map((d) => d.id).join(',')]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        Carregando...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const selectedDevice = selectedId ? devices.find((d) => d.id === selectedId) || null : null;

  const handlePair = async () => {
    setPairError('');
    try {
      await claimPairingCode(pairCode, user.uid, pairName, driveApiKey);
      setPairCode('');
      setPairName('');
      setShowPair(false);
    } catch (err) {
      setPairError(err instanceof Error ? err.message : 'Erro ao parear.');
    }
  };

  const handleSaveApiKey = async () => {
    const firestore = db;
    if (!firestore) return;
    await setDoc(
      doc(firestore, 'users', user.uid),
      {
        driveApiKey,
        cloudinaryCloudName,
        cloudinaryUploadPreset,
        updatedAt: Date.now(),
      },
      { merge: true }
    );
    await Promise.all(
      devices.map((d) => updateDoc(doc(firestore, 'devices', d.id), { driveApiKey }))
    );
    setShowSettings(false);
  };

  const handleCopyLogs = async () => {
    const lines = devices.map((d) => {
      const st = statuses[d.id];
      const warnText = st?.warnings?.length ? st.warnings.join(' | ') : 'Nenhum';
      return [
        `[${d.name}] (${d.id})`,
        `  Status: ${st?.online ? 'Online' : 'Offline'}`,
        `  Slide atual: ${st?.currentSlide || '—'}`,
        `  Última sync: ${formatTime(st?.lastSync)}`,
        `  Cache: ${st?.cacheUsedMB ?? 0}MB | Livre: ${st?.freeStorageMB ?? 0}MB`,
        `  Alertas: ${warnText}`,
      ].join('\n');
    });
    await navigator.clipboard?.writeText(lines.join('\n\n') || 'Nenhuma TV pareada.');
    setCopiedLogs(true);
    window.setTimeout(() => setCopiedLogs(false), 2000);
  };

  const totalWarnings = devices.reduce(
    (acc, d) => acc + (statuses[d.id]?.warnings?.length || 0),
    0
  );

  return (
    <div className="min-h-screen bg-slate-950 text-white pb-28">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/85 backdrop-blur-md px-5 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          {selectedDevice ? (
            <button
              onClick={() => setSelectedId(null)}
              className="flex items-center gap-2 text-slate-200 hover:text-white font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Voltar ao Painel</span>
            </button>
          ) : (
            <h1 className="text-2xl font-bold tracking-tight">Painel</h1>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowLogs(true)}
              title="Logs dos aparelhos"
              className="relative p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 transition cursor-pointer"
            >
              <FileText className="w-5 h-5 text-slate-200" />
              {totalWarnings > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-[10px] font-bold text-slate-950 flex items-center justify-center">
                  {totalWarnings}
                </span>
              )}
            </button>
            <button
              onClick={() => setShowSettings(true)}
              title="Configurações"
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 transition cursor-pointer"
            >
              <Settings className="w-5 h-5 text-slate-200" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Area */}
      <main className="max-w-4xl mx-auto px-5 pt-6">
        {selectedDevice ? (
          <DeviceEditor
            device={selectedDevice}
            status={statuses[selectedDevice.id]}
            otherDevices={devices.filter((d) => d.id !== selectedDevice.id)}
            cloudinaryCloudName={cloudinaryCloudName}
            cloudinaryUploadPreset={cloudinaryUploadPreset}
            onSave={saveDeviceConfig}
            onDelete={async (id) => {
              await deleteDevice(id);
              setSelectedId(null);
            }}
          />
        ) : (
          <>
            {devices.length === 0 ? (
              <div className="mt-16 text-center text-slate-400 space-y-3">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                  <Tv className="w-8 h-8 text-slate-500" />
                </div>
                <p className="text-lg font-medium text-slate-200">Nenhuma TV pareada ainda</p>
                <p className="text-sm max-w-xs mx-auto">
                  Toque no botão <strong>+</strong> abaixo e digite o código exibido na sua TV ou tablet.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {devices.map((d) => {
                  const st = statuses[d.id];
                  const isOnline = Boolean(st?.online);
                  return (
                    <button
                      key={d.id}
                      onClick={() => setSelectedId(d.id)}
                      className="relative aspect-[4/3] rounded-3xl bg-slate-900/90 hover:bg-slate-800/90 border border-white/10 hover:border-sky-400/50 p-5 flex flex-col items-center justify-center text-center transition shadow-lg cursor-pointer group"
                    >
                      {/* Online / Offline status dot (top-right) */}
                      <span
                        title={isOnline ? 'Online' : 'Offline'}
                        className={`absolute top-4 right-4 w-3.5 h-3.5 rounded-full ${
                          isOnline
                            ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]'
                            : 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.85)]'
                        }`}
                      />

                      <Tv className="w-8 h-8 text-slate-400 group-hover:text-sky-400 mb-3 transition" />
                      <span className="text-lg font-bold text-white truncate max-w-full">
                        {d.name}
                      </span>
                      <span
                        className={`text-xs mt-1 ${
                          isOnline ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {isOnline ? 'Online' : 'Offline'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      {/* Centered Circular "+" FAB (only on grid home) */}
      {!selectedDevice && (
        <button
          onClick={() => setShowPair(true)}
          title="Adicionar TV"
          className="fixed bottom-7 left-1/2 -translate-x-1/2 z-30 w-16 h-16 rounded-full bg-sky-500 hover:bg-sky-400 active:scale-95 text-white shadow-[0_8px_30px_rgba(14,165,233,0.45)] flex items-center justify-center transition cursor-pointer"
        >
          <Plus className="w-8 h-8 stroke-[2.5]" />
        </button>
      )}

      {/* Modal: Parear Nova TV */}
      {showPair && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-white/15 rounded-3xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-xl font-bold">Parear Nova TV / Tablet</h3>
            {pairError && <div className="text-sm text-rose-400">{pairError}</div>}
            <input
              value={pairCode}
              onChange={(e) => setPairCode(e.target.value.toUpperCase())}
              placeholder="Código da TV (ex: AB3K9P)"
              maxLength={8}
              className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 font-mono text-2xl tracking-widest uppercase text-center"
            />
            <input
              value={pairName}
              onChange={(e) => setPairName(e.target.value)}
              placeholder="Nome desta tela (ex: TV 1)"
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowPair(false)}
                className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handlePair}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 font-semibold cursor-pointer"
              >
                Parear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Logs & Diagnóstico dos Aparelhos */}
      {showLogs && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-white/15 rounded-3xl p-6 max-w-2xl w-full max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-sky-400" />
                <h3 className="text-xl font-bold">Logs dos Aparelhos</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyLogs}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                >
                  {copiedLogs ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLogs ? 'Copiado!' : 'Copiar Relatório'}
                </button>
                <button
                  onClick={() => setShowLogs(false)}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto space-y-3 pr-1">
              {devices.length === 0 && (
                <p className="text-sm text-slate-400 text-center py-8">
                  Nenhum aparelho pareado para coletar logs.
                </p>
              )}
              {devices.map((d) => {
                const st = statuses[d.id];
                const isOnline = Boolean(st?.online);
                return (
                  <div
                    key={d.id}
                    className="bg-slate-950 border border-white/10 rounded-2xl p-4 space-y-2 text-sm"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-white">{d.name}</span>
                        <span className="ml-2 text-xs text-slate-500 font-mono">{d.id.slice(0, 8)}</span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          isOnline ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isOnline ? 'bg-emerald-400' : 'bg-rose-500'
                          }`}
                        />
                        {isOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-slate-400">
                      <div>Slide atual: <strong className="text-slate-200">{st?.currentSlide || '—'}</strong></div>
                      <div>Última sync: <strong className="text-slate-200">{formatTime(st?.lastSync)}</strong></div>
                      <div className="flex items-center gap-1">
                        <HardDrive className="w-3 h-3" />
                        <span>
                          Cache <strong className="text-slate-200">{st?.cacheUsedMB ?? 0}MB</strong>
                          {st?.freeStorageMB ? ` • Livre ${st.freeStorageMB}MB` : ''}
                        </span>
                      </div>
                    </div>

                    {st?.warnings && st.warnings.length > 0 && (
                      <div className="bg-amber-500/10 border border-amber-400/25 rounded-xl p-2.5 text-xs text-amber-200 space-y-1">
                        <div className="flex items-center gap-1 font-semibold text-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5" /> Alertas recentes:
                        </div>
                        {st.warnings.map((w, idx) => (
                          <div key={idx}>• {w}</div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Configurações (Drive API Key + Sair) */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-white/15 rounded-3xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-xl font-bold">Configurações</h3>
            <div>
              <label className="block text-sm text-slate-300 mb-1">
                Chave Google Drive API (Gratuita)
              </label>
              <p className="text-xs text-slate-400 mb-2">
                Necessária para listar pastas públicas e baixar vídeos maiores que 100 MB.
              </p>
              <input
                value={driveApiKey}
                onChange={(e) => setDriveApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 font-mono text-sm"
              />
            </div>

            <div className="pt-2 border-t border-white/10 space-y-2">
              <label className="block text-sm text-slate-300">
                Cloudinary (Upload Direto Grátis — sem cartão)
              </label>
              <input
                value={cloudinaryCloudName}
                onChange={(e) => setCloudinaryCloudName(e.target.value)}
                placeholder="Cloud Name (ex: dxyz123)"
                className="w-full px-4 py-2 rounded-xl bg-slate-950 border border-white/10 font-mono text-xs"
              />
              <input
                value={cloudinaryUploadPreset}
                onChange={(e) => setCloudinaryUploadPreset(e.target.value)}
                placeholder="Upload Preset Unsigned (ex: midia_indoor)"
                className="w-full px-4 py-2 rounded-xl bg-slate-950 border border-white/10 font-mono text-xs"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <button
                onClick={() => auth && signOut(auth)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white text-sm font-semibold cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Sair da Conta
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowSettings(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer"
                >
                  Fechar
                </button>
                <button
                  onClick={handleSaveApiKey}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 font-semibold cursor-pointer"
                >
                  Salvar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
