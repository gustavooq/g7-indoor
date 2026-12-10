import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { Tv, Plus, Settings, LogOut, Wifi, WifiOff, HardDrive } from 'lucide-react';
import { auth, db } from '../lib/firebase';
import type { DeviceDoc, DeviceStatus } from '../types/models';
import { claimPairingCode } from '../services/pairing';
import { deleteDevice, saveDeviceConfig, subscribeOwnerDevices } from '../services/deviceConfig';
import { subscribeDeviceStatus } from '../services/presence';
import { LoginPage } from './LoginPage';
import { DeviceEditor } from './DeviceEditor';

export function AdminApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [devices, setDevices] = useState<DeviceDoc[]>([]);
  const [statuses, setStatuses] = useState<Record<string, DeviceStatus | null>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [driveApiKey, setDriveApiKey] = useState('');
  const [showPair, setShowPair] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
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
      if (snap.exists()) setDriveApiKey((snap.data().driveApiKey as string) || '');
    });
    return subscribeOwnerDevices(user.uid, (list) => {
      setDevices(list);
      if (list.length > 0 && !selectedId) setSelectedId(list[0].id);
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
    return <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">Carregando...</div>;
  }

  if (!user) {
    return <LoginPage />;
  }

  const selectedDevice = devices.find((d) => d.id === selectedId) || devices[0] || null;

  const handlePair = async () => {
    setPairError('');
    try {
      const id = await claimPairingCode(pairCode, user.uid, pairName, driveApiKey);
      setSelectedId(id);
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
    await setDoc(doc(firestore, 'users', user.uid), { driveApiKey, updatedAt: Date.now() }, { merge: true });
    await Promise.all(
      devices.map((d) => updateDoc(doc(firestore, 'devices', d.id), { driveApiKey }))
    );
    setShowSettings(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-white/10 bg-slate-900/80 backdrop-blur px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Tv className="w-6 h-6 text-sky-400" />
          <span className="text-xl font-bold">Mídia Indoor • Painel</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPair(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Adicionar Tela
          </button>
          <button
            onClick={() => setShowSettings(true)}
            title="Chave Google Drive API"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            onClick={() => auth && signOut(auth)}
            title="Sair"
            className="p-2 rounded-xl bg-white/10 hover:bg-rose-600 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-6 grid lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-3 space-y-3">
          <h2 className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
            Suas Telas ({devices.length})
          </h2>
          {devices.length === 0 && (
            <div className="bg-slate-900 border border-white/10 rounded-2xl p-4 text-sm text-slate-400">
              Nenhuma TV pareada ainda. Clique em <strong>Adicionar Tela</strong> e digite o código da TV.
            </div>
          )}
          {devices.map((d) => {
            const st = statuses[d.id];
            const active = selectedDevice?.id === d.id;
            return (
              <button
                key={d.id}
                onClick={() => setSelectedId(d.id)}
                className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer ${
                  active
                    ? 'bg-sky-600/20 border-sky-400/50'
                    : 'bg-slate-900 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold truncate">{d.name}</span>
                  {st?.online ? (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                      <Wifi className="w-3.5 h-3.5" /> Online
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <WifiOff className="w-3.5 h-3.5" /> Offline
                    </span>
                  )}
                </div>
                {st && (
                  <div className="text-xs text-slate-400 flex items-center gap-2 mt-1">
                    <HardDrive className="w-3 h-3" />
                    <span>Cache: {st.cacheUsedMB ?? 0}MB</span>
                    {st.freeStorageMB > 0 && <span>• Livre: {st.freeStorageMB}MB</span>}
                  </div>
                )}
              </button>
            );
          })}
        </aside>

        <main className="lg:col-span-9">
          {selectedDevice ? (
            <DeviceEditor
              device={selectedDevice}
              otherDevices={devices.filter((d) => d.id !== selectedDevice.id)}
              onSave={saveDeviceConfig}
              onDelete={async (id) => {
                await deleteDevice(id);
                setSelectedId(null);
              }}
            />
          ) : (
            <div className="bg-slate-900 border border-white/10 rounded-2xl p-12 text-center text-slate-400">
              Selecione ou pareie uma TV para configurar os conteúdos dela de forma independente.
            </div>
          )}
        </main>
      </div>

      {showPair && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-white/15 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-xl font-bold">Parear Nova TV / Tablet</h3>
            {pairError && <div className="text-sm text-rose-400">{pairError}</div>}
            <input
              value={pairCode}
              onChange={(e) => setPairCode(e.target.value.toUpperCase())}
              placeholder="Código da TV (ex: AB3K9P)"
              maxLength={6}
              className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 font-mono text-2xl tracking-widest uppercase text-center"
            />
            <input
              value={pairName}
              onChange={(e) => setPairName(e.target.value)}
              placeholder="Nome desta tela (ex: TV Sala)"
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowPair(false)} className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer">
                Cancelar
              </button>
              <button onClick={handlePair} className="px-4 py-2 rounded-xl bg-sky-600 font-semibold cursor-pointer">
                Parear
              </button>
            </div>
          </div>
        </div>
      )}

      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-white/15 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-xl font-bold">Chave Google Drive API (Gratuita)</h3>
            <p className="text-xs text-slate-400">
              Necessária para listar pastas públicas e baixar vídeos maiores que 100 MB sem aviso de vírus.
            </p>
            <input
              value={driveApiKey}
              onChange={(e) => setDriveApiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 font-mono text-sm"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowSettings(false)} className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer">
                Cancelar
              </button>
              <button onClick={handleSaveApiKey} className="px-4 py-2 rounded-xl bg-sky-600 font-semibold cursor-pointer">
                Salvar Chave
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
