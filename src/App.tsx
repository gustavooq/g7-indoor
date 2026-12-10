import { Capacitor } from '@capacitor/core';
import { Tv, Sliders } from 'lucide-react';
import { PlayerApp } from './player/PlayerApp';
import { AdminApp } from './admin/AdminApp';

export default function App() {
  // On Android TV / Tablet APK, always boot straight into the fullscreen Player
  if (Capacitor.isNativePlatform()) {
    return <PlayerApp />;
  }

  const path = window.location.pathname;
  const hash = window.location.hash;

  if (path.startsWith('/admin') || hash.startsWith('#/admin')) {
    return <AdminApp />;
  }
  if (path.startsWith('/player') || hash.startsWith('#/player')) {
    return <PlayerApp />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-8">
      <h1 className="text-4xl font-bold mb-3">Mídia Indoor</h1>
      <p className="text-slate-400 mb-10 text-center max-w-md">
        Escolha o modo que deseja abrir no navegador:
      </p>
      <div className="grid sm:grid-cols-2 gap-6 max-w-xl w-full">
        <a
          href="/admin"
          className="bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-3xl p-8 flex flex-col items-center text-center transition"
        >
          <Sliders className="w-10 h-10 text-sky-400 mb-4" />
          <span className="text-xl font-bold mb-1">Painel de Controle</span>
          <span className="text-sm text-slate-400">Gerenciar TVs, Drive, avisos, RSS e clima</span>
        </a>
        <a
          href="/player"
          className="bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-3xl p-8 flex flex-col items-center text-center transition"
        >
          <Tv className="w-10 h-10 text-emerald-400 mb-4" />
          <span className="text-xl font-bold mb-1">Preview do Player</span>
          <span className="text-sm text-slate-400">Visualizar a tela da TV/tablet em tela cheia</span>
        </a>
      </div>
    </div>
  );
}
