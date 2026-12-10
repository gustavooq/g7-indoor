import { Tv } from 'lucide-react';

interface Props {
  code: string;
  firebaseReady: boolean;
  onDemoMode?: () => void;
}

export function PairingScreen({ code, firebaseReady, onDemoMode }: Props) {
  return (
    <div className="w-full h-full bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 flex flex-col items-center justify-center p-10 text-center text-white">
      <div className="w-20 h-20 rounded-3xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center mb-6">
        <Tv className="w-10 h-10 text-sky-400" />
      </div>
      <h1 className="text-4xl font-bold mb-3">Parear esta Tela</h1>
      <p className="text-xl text-slate-300 max-w-xl mb-8">
        Abra o <strong>Painel Web</strong> no celular ou computador, clique em{' '}
        <strong>Adicionar Tela</strong> e digite o código abaixo:
      </p>
      <div className="bg-white/10 border border-white/20 rounded-3xl px-12 py-6 text-6xl font-mono font-extrabold tracking-[0.35em] text-sky-300 mb-8">
        {code || '------'}
      </div>
      {!firebaseReady && (
        <div className="bg-amber-500/15 border border-amber-400/30 text-amber-200 rounded-2xl px-6 py-4 max-w-xl mb-6 text-sm">
          Firebase ainda não configurado no arquivo <code>.env</code>. Siga o guia{' '}
          <code>SETUP-FIREBASE.md</code> ou teste o modo demonstração abaixo.
        </div>
      )}
      {onDemoMode && (
        <button
          onClick={onDemoMode}
          className="px-6 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold cursor-pointer"
        >
          Testar Player em Modo Demonstração
        </button>
      )}
    </div>
  );
}
