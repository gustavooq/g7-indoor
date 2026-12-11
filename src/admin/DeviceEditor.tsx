import { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Save,
  Search,
  Copy,
  Upload,
  Film,
  Megaphone,
  LayoutGrid,
  Cpu,
  RefreshCw,
  RotateCcw,
  Eraser,
  Pin,
} from 'lucide-react';
import type {
  DeviceConfig,
  DeviceDoc,
  DeviceStatus,
  NoticeItem,
  OverlayPosition,
  RotationDeg,
} from '../types/models';
import { cloneDeviceConfig, sendRemoteCommand } from '../services/deviceConfig';
import { searchCities } from '../services/weather';
import { uploadToCloudinary } from '../services/cloudinary';

type TabKey = 'media' | 'notices' | 'widgets' | 'device';

const RSS_PRESETS = [
  { label: 'G1', url: 'https://g1.globo.com/rss/g1/' },
  { label: 'UOL', url: 'https://rss.uol.com.br/feed/noticias.xml' },
  { label: 'CNN Brasil', url: 'https://www.cnnbrasil.com.br/feed/' },
  { label: 'Agência Brasil', url: 'https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml' },
  { label: 'InfoMoney', url: 'https://www.infomoney.com.br/feed/' },
];

const NOTICE_COLORS = [
  { name: 'Azul', hex: '#0284c7' },
  { name: 'Verde', hex: '#059669' },
  { name: 'Âmbar', hex: '#d97706' },
  { name: 'Vermelho', hex: '#dc2626' },
  { name: 'Roxo', hex: '#7c3aed' },
];

interface Props {
  device: DeviceDoc;
  status?: DeviceStatus | null;
  otherDevices: DeviceDoc[];
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  onSave: (deviceId: string, name: string, config: DeviceConfig) => Promise<void>;
  onDelete: (deviceId: string) => Promise<void>;
}

export function DeviceEditor({
  device,
  status,
  otherDevices,
  cloudinaryCloudName = '',
  cloudinaryUploadPreset = '',
  onSave,
  onDelete,
}: Props) {
  const [tab, setTab] = useState<TabKey>('media');
  const [name, setName] = useState(device.name);
  const [config, setConfig] = useState<DeviceConfig>(() => cloneDeviceConfig(device.config));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState('');
  const [cityQuery, setCityQuery] = useState(device.config.weather.city);
  const [cityResults, setCityResults] = useState<
    Array<{ name: string; admin1?: string; country: string; lat: number; lon: number }>
  >([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setName(device.name);
    setConfig(cloneDeviceConfig(device.config));
    setCityQuery(device.config.weather.city);
    setCityResults([]);
  }, [device.id]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(''), 3500);
  };

  const handleCopyFrom = (sourceId: string) => {
    const src = otherDevices.find((d) => d.id === sourceId);
    if (!src) return;
    setConfig(cloneDeviceConfig(src.config));
    setCityQuery(src.config.weather.city);
    showToast(`Configuração copiada de ${src.name}. Clique em Salvar para aplicar.`);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(device.id, name, config);
      showToast('Configuração salva e enviada para esta TV!');
    } finally {
      setSaving(false);
    }
  };

  const handleDirectUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadErr('');
    setUploading(true);
    try {
      const item = await uploadToCloudinary(
        file,
        cloudinaryCloudName,
        cloudinaryUploadPreset,
        config.drive.maxFileSizeMB
      );
      setConfig((c) => ({
        ...c,
        uploadedMedia: [item, ...(c.uploadedMedia || [])],
      }));
      showToast(`"${file.name}" enviado! Clique em Salvar para exibir na TV.`);
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Erro ao enviar arquivo.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCommand = async (type: 'sync' | 'reload' | 'clear_cache', label: string) => {
    await sendRemoteCommand(device.id, type);
    showToast(`Comando "${label}" enviado para ${name}!`);
  };

  const addNotice = () => {
    const item: NoticeItem = {
      id: `notice-${Date.now()}`,
      title: 'Novo Aviso',
      body: '',
      accentColor: '#0284c7',
      durationSec: 10,
      enabled: true,
      pinned: false,
    };
    setConfig((c) => ({ ...c, notices: [item, ...c.notices] }));
  };

  const toggleRssPreset = (url: string) => {
    setConfig((c) => {
      const exists = c.rss.feeds.includes(url);
      return {
        ...c,
        rss: {
          ...c.rss,
          feeds: exists ? c.rss.feeds.filter((f) => f !== url) : [...c.rss.feeds, url],
        },
      };
    });
  };

  const handleSearchCity = async () => {
    const res = await searchCities(cityQuery);
    setCityResults(res);
  };

  const isOnline = Boolean(status?.online);

  return (
    <div className="space-y-5">
      {/* Top TV Summary + Save */}
      <div className="bg-slate-900/90 border border-white/10 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-[200px]">
          <span
            className={`w-3 h-3 rounded-full shrink-0 ${
              isOnline
                ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                : 'bg-rose-500'
            }`}
          />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Nome da TV"
            className="bg-transparent text-xl font-bold text-white outline-none border-b border-transparent focus:border-sky-400 w-full"
          />
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white font-semibold cursor-pointer shadow-lg shadow-sky-500/20"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Salvando...' : 'Salvar Alterações'}
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-sm">
          {feedback}
        </div>
      )}

      {/* 4-Tab Segmented Bar */}
      <div className="grid grid-cols-4 gap-1.5 bg-slate-900 border border-white/10 p-1.5 rounded-2xl">
        {[
          { id: 'media' as const, label: 'Mídia', icon: Film },
          { id: 'notices' as const, label: 'Avisos', icon: Megaphone },
          { id: 'widgets' as const, label: 'Widgets', icon: LayoutGrid },
          { id: 'device' as const, label: 'Aparelho', icon: Cpu },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                active
                  ? 'bg-sky-500 text-white shadow'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MÍDIA & REPRODUÇÃO */}
      {tab === 'media' && (
        <div className="space-y-4">
          {/* Direct Upload (Cloudinary) */}
          <section className="bg-slate-900 border border-white/10 rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold">Envio Direto para esta TV</h3>
                <p className="text-xs text-slate-400">Envie fotos ou vídeos direto do celular/PC (via Cloudinary grátis).</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/mp4,video/webm"
                className="hidden"
                onChange={(e) => handleDirectUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-sm font-semibold cursor-pointer shrink-0"
              >
                <Upload className="w-4 h-4" />
                {uploading ? 'Enviando...' : 'Enviar Foto / Vídeo'}
              </button>
            </div>

            {uploadErr && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs">
                {uploadErr}
              </div>
            )}

            {(config.uploadedMedia || []).length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {(config.uploadedMedia || []).map((m) => (
                  <div
                    key={m.id}
                    className="relative bg-slate-950 border border-white/10 rounded-2xl overflow-hidden group"
                  >
                    {m.kind === 'image' ? (
                      <img src={m.url} alt={m.name} className="w-full h-24 object-cover" />
                    ) : (
                      <div className="w-full h-24 flex items-center justify-center bg-slate-900 text-slate-400 text-xs">
                        Vídeo MP4
                      </div>
                    )}
                    <div className="p-2 flex items-center justify-between gap-1 text-xs">
                      <span className="truncate text-slate-300">{m.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((c) => ({
                            ...c,
                            uploadedMedia: (c.uploadedMedia || []).filter((x) => x.id !== m.id),
                          }))
                        }
                        className="p-1 text-rose-400 hover:bg-rose-500/20 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Google Drive */}
          <section className="bg-slate-900 border border-white/10 rounded-3xl p-5 space-y-4">
            <h3 className="text-base font-bold">Google Drive (só para esta TV)</h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Link da pasta pública do Google Drive
              </label>
              <input
                aria-label="Link da pasta pública do Google Drive"
                value={config.drive.folderUrl}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, drive: { ...c.drive, folderUrl: e.target.value } }))
                }
                placeholder="https://drive.google.com/drive/folders/..."
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Links individuais de arquivos públicos (um por linha)
              </label>
              <textarea
                rows={2}
                value={config.drive.fileLinks.join('\n')}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    drive: {
                      ...c.drive,
                      fileLinks: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                    },
                  }))
                }
                placeholder="https://drive.google.com/file/d/..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono"
              />
            </div>
          </section>

          {/* Reprodução + Tempos */}
          <section className="bg-slate-900 border border-white/10 rounded-3xl p-5 space-y-4">
            <h3 className="text-base font-bold">Reprodução & Tempos</h3>

            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="block text-slate-400 mb-1.5">Preenchimento</span>
                <div className="grid grid-cols-2 gap-1 bg-slate-950 p-1 rounded-xl border border-white/10">
                  {(['cover', 'contain'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        setConfig((c) => ({ ...c, playback: { ...c.playback, fitMode: mode } }))
                      }
                      className={`py-1.5 rounded-lg font-semibold cursor-pointer ${
                        config.playback.fitMode === mode ? 'bg-sky-500 text-white' : 'text-slate-400'
                      }`}
                    >
                      {mode === 'cover' ? 'Preencher' : 'Ajustar'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-slate-400 mb-1.5">Áudio dos Vídeos</span>
                <div className="grid grid-cols-2 gap-1 bg-slate-950 p-1 rounded-xl border border-white/10">
                  {[true, false].map((muted) => (
                    <button
                      key={String(muted)}
                      type="button"
                      onClick={() =>
                        setConfig((c) => ({ ...c, playback: { ...c.playback, videoMuted: muted } }))
                      }
                      className={`py-1.5 rounded-lg font-semibold cursor-pointer ${
                        config.playback.videoMuted === muted ? 'bg-sky-500 text-white' : 'text-slate-400'
                      }`}
                    >
                      {muted ? 'Mudo' : 'Com som'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-slate-400 mb-1.5">Ordem</span>
                <div className="grid grid-cols-2 gap-1 bg-slate-950 p-1 rounded-xl border border-white/10">
                  {(['sequential', 'shuffle'] as const).map((ord) => (
                    <button
                      key={ord}
                      type="button"
                      onClick={() =>
                        setConfig((c) => ({ ...c, playback: { ...c.playback, order: ord } }))
                      }
                      className={`py-1.5 rounded-lg font-semibold cursor-pointer ${
                        config.playback.order === ord ? 'bg-sky-500 text-white' : 'text-slate-400'
                      }`}
                    >
                      {ord === 'sequential' ? 'Sequencial' : 'Aleatório'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="block text-slate-400 mb-1">Duração por imagem (s)</span>
                <input
                  type="number"
                  min={3}
                  value={config.drive.imageDurationSec}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      drive: { ...c.drive, imageDurationSec: Number(e.target.value) || 10 },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10"
                />
              </div>
              <div>
                <span className="block text-slate-400 mb-1">Intercalar a cada N mídias</span>
                <input
                  type="number"
                  min={1}
                  value={config.playback.interleaveEvery}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      playback: { ...c.playback, interleaveEvery: Number(e.target.value) || 2 },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10"
                />
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: AVISOS */}
      {tab === 'notices' && (
        <section className="bg-slate-900 border border-white/10 rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold">Avisos Rápidos</h3>
            <button
              type="button"
              onClick={addNotice}
              className="flex items-center gap-1 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Novo Aviso
            </button>
          </div>
          {config.notices.length === 0 && (
            <p className="text-sm text-slate-400">Nenhum aviso cadastrado para esta TV.</p>
          )}
          <div className="space-y-3">
            {config.notices.map((n, idx) => (
              <div key={n.id} className="bg-slate-950 border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    value={n.title}
                    onChange={(e) => {
                      const next = [...config.notices];
                      next[idx] = { ...n, title: e.target.value };
                      setConfig((c) => ({ ...c, notices: next }));
                    }}
                    placeholder="Título do aviso"
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 font-semibold text-sm"
                  />
                  <button
                    type="button"
                    title="Travar aviso urgente na tela"
                    onClick={() => {
                      const next = [...config.notices];
                      next[idx] = { ...n, pinned: !n.pinned };
                      setConfig((c) => ({ ...c, notices: next }));
                    }}
                    className={`flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      n.pinned
                        ? 'bg-rose-600 text-white'
                        : 'bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                    {n.pinned ? 'Fixo' : 'Fixar'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((c) => ({
                        ...c,
                        notices: c.notices.filter((item) => item.id !== n.id),
                      }))
                    }
                    className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={n.body}
                  onChange={(e) => {
                    const next = [...config.notices];
                    next[idx] = { ...n, body: e.target.value };
                    setConfig((c) => ({ ...c, notices: next }));
                  }}
                  placeholder="Mensagem do aviso..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-sm"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    {NOTICE_COLORS.map((col) => (
                      <button
                        key={col.hex}
                        type="button"
                        title={col.name}
                        onClick={() => {
                          const next = [...config.notices];
                          next[idx] = { ...n, accentColor: col.hex };
                          setConfig((c) => ({ ...c, notices: next }));
                        }}
                        className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                          (n.accentColor || '#0284c7') === col.hex
                            ? 'border-white scale-110'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: col.hex }}
                      />
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={n.enabled}
                      onChange={(e) => {
                        const next = [...config.notices];
                        next[idx] = { ...n, enabled: e.target.checked };
                        setConfig((c) => ({ ...c, notices: next }));
                      }}
                    />
                    Ativo
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-slate-400">Início</span>
                    <input
                      type="datetime-local"
                      value={n.startAt || ''}
                      onChange={(e) => {
                        const next = [...config.notices];
                        next[idx] = { ...n, startAt: e.target.value || undefined };
                        setConfig((c) => ({ ...c, notices: next }));
                      }}
                      className="w-full mt-1 px-2 py-1.5 rounded-lg bg-slate-900 border border-white/10"
                    />
                  </div>
                  <div>
                    <span className="text-slate-400">Expira em</span>
                    <input
                      type="datetime-local"
                      value={n.expiresAt || ''}
                      onChange={(e) => {
                        const next = [...config.notices];
                        next[idx] = { ...n, expiresAt: e.target.value || undefined };
                        setConfig((c) => ({ ...c, notices: next }));
                      }}
                      className="w-full mt-1 px-2 py-1.5 rounded-lg bg-slate-900 border border-white/10"
                    />
                  </div>
                  <div>
                    <span className="text-slate-400">Duração (s)</span>
                    <input
                      type="number"
                      min={3}
                      value={n.durationSec}
                      onChange={(e) => {
                        const next = [...config.notices];
                        next[idx] = { ...n, durationSec: Number(e.target.value) || 10 };
                        setConfig((c) => ({ ...c, notices: next }));
                      }}
                      className="w-full mt-1 px-2 py-1.5 rounded-lg bg-slate-900 border border-white/10"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 3: WIDGETS (RSS, CLIMA, COTAÇÕES, RELÓGIO & QR) */}
      {tab === 'widgets' && (
        <div className="space-y-4">
          <section className="bg-slate-900 border border-white/10 rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Notícias do Dia (RSS)</h3>
              <input
                type="checkbox"
                checked={config.rss.enabled}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, rss: { ...c.rss, enabled: e.target.checked } }))
                }
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {RSS_PRESETS.map((p) => {
                const active = config.rss.feeds.includes(p.url);
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => toggleRssPreset(p.url)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer border ${
                      active
                        ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {p.label}
                  </button>
                );
              })}
            </div>

            <textarea
              rows={2}
              value={config.rss.feeds.join('\n')}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  rss: {
                    ...c.rss,
                    feeds: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                  },
                }))
              }
              placeholder="https://g1.globo.com/rss/g1/"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono"
            />
          </section>

          <section className="bg-slate-900 border border-white/10 rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Clima (Open-Meteo) & Cotações</h3>
              <input
                type="checkbox"
                checked={config.weather.enabled}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, weather: { ...c.weather, enabled: e.target.checked } }))
                }
              />
            </div>
            <div className="flex gap-2">
              <input
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Buscar cidade..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-sm"
              />
              <button
                type="button"
                onClick={handleSearchCity}
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
            {cityResults.length > 0 && (
              <div className="bg-slate-950 rounded-xl border border-white/10 divide-y divide-white/5 text-xs">
                {cityResults.map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setConfig((c) => ({
                        ...c,
                        weather: { ...c.weather, city: r.name, lat: r.lat, lon: r.lon },
                      }));
                      setCityQuery(r.name);
                      setCityResults([]);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-white/10 cursor-pointer"
                  >
                    {r.name} {r.admin1 ? `— ${r.admin1}` : ''} ({r.country})
                  </button>
                ))}
              </div>
            )}
            <div className="text-xs text-slate-400">
              Cidade atual: <strong>{config.weather.city}</strong>
            </div>
            <label className="pt-2 border-t border-white/10 flex items-center justify-between text-sm">
              <span>Exibir Cotações (Dólar, Euro, BTC)</span>
              <input
                type="checkbox"
                checked={config.quotes.enabled}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, quotes: { ...c.quotes, enabled: e.target.checked } }))
                }
              />
            </label>
          </section>

          <section className="bg-slate-900 border border-white/10 rounded-3xl p-5 space-y-3 text-sm">
            <h3 className="text-base font-bold">Relógio & QR Code</h3>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.overlay.showClock}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, overlay: { ...c.overlay, showClock: e.target.checked } }))
                }
              />
              Mostrar relógio e data
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.overlay.qrEnabled}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, overlay: { ...c.overlay, qrEnabled: e.target.checked } }))
                }
              />
              Mostrar QR Code
            </label>
            {config.overlay.qrEnabled && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={config.overlay.qrLabel}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, overlay: { ...c.overlay, qrLabel: e.target.value } }))
                  }
                  placeholder="Legenda (ex: Wi-Fi)"
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs"
                />
                <input
                  value={config.overlay.qrUrl}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, overlay: { ...c.overlay, qrUrl: e.target.value } }))
                  }
                  placeholder="https://..."
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs"
                />
              </div>
            )}
            <div className="text-xs">
              <span className="block text-slate-400 mb-1.5">Posição na tela</span>
              <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-xl border border-white/10">
                {(
                  [
                    ['bottom-right', 'Inf. Direito'],
                    ['bottom-left', 'Inf. Esquerdo'],
                    ['top-right', 'Sup. Direito'],
                  ] as Array<[OverlayPosition, string]>
                ).map(([pos, label]) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() =>
                      setConfig((c) => ({ ...c, overlay: { ...c.overlay, position: pos } }))
                    }
                    className={`py-1.5 rounded-lg font-semibold cursor-pointer ${
                      (config.overlay.position || 'bottom-right') === pos
                        ? 'bg-sky-500 text-white'
                        : 'text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: APARELHO & COMANDOS REMOTOS */}
      {tab === 'device' && (
        <div className="space-y-4">
          <section className="bg-slate-900 border border-white/10 rounded-3xl p-5 space-y-3">
            <h3 className="text-base font-bold">Comandos Remotos (em tempo real)</h3>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleCommand('sync', 'Sincronizar Agora')}
                className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-2xl bg-sky-600/20 hover:bg-sky-600/40 border border-sky-400/30 text-sky-200 font-semibold cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Sincronizar
              </button>
              <button
                type="button"
                onClick={() => handleCommand('reload', 'Reiniciar Player')}
                className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-2xl bg-amber-600/20 hover:bg-amber-600/40 border border-amber-400/30 text-amber-200 font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reiniciar TV
              </button>
              <button
                type="button"
                onClick={() => handleCommand('clear_cache', 'Limpar Cache')}
                className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-2xl bg-rose-600/20 hover:bg-rose-600/40 border border-rose-400/30 text-rose-200 font-semibold cursor-pointer"
              >
                <Eraser className="w-4 h-4" />
                Limpar Cache
              </button>
            </div>
          </section>

          <section className="bg-slate-900 border border-white/10 rounded-3xl p-5 space-y-4 text-xs">
            <h3 className="text-base font-bold">Tela, Modo Noturno & Armazenamento</h3>

            <div>
              <span className="block text-slate-400 mb-1.5">Rotação da Tela</span>
              <div className="grid grid-cols-4 gap-1 bg-slate-950 p-1 rounded-xl border border-white/10">
                {([0, 90, 180, 270] as RotationDeg[]).map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() =>
                      setConfig((c) => ({ ...c, playback: { ...c.playback, rotationDeg: deg } }))
                    }
                    className={`py-1.5 rounded-lg font-semibold cursor-pointer ${
                      (config.playback.rotationDeg || 0) === deg
                        ? 'bg-sky-500 text-white'
                        : 'text-slate-400'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <span className="text-sm font-semibold">Modo Noturno (Brilho Reduzido)</span>
              <input
                type="checkbox"
                checked={config.nightMode.enabled}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, nightMode: { ...c.nightMode, enabled: e.target.checked } }))
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-slate-400">Início</span>
                <input
                  type="time"
                  value={config.nightMode.startTime}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, nightMode: { ...c.nightMode, startTime: e.target.value } }))
                  }
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/10"
                />
              </div>
              <div>
                <span className="text-slate-400">Fim</span>
                <input
                  type="time"
                  value={config.nightMode.endTime}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, nightMode: { ...c.nightMode, endTime: e.target.value } }))
                  }
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/10"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10">
              <div>
                <span className="text-slate-400">Teto de cache (MB)</span>
                <input
                  type="number"
                  min={50}
                  value={config.playback.maxCacheMB}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      playback: { ...c.playback, maxCacheMB: Number(e.target.value) || 500 },
                    }))
                  }
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/10"
                />
              </div>
              <div>
                <span className="text-slate-400">Limite por arquivo (MB)</span>
                <input
                  type="number"
                  min={10}
                  value={config.drive.maxFileSizeMB}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      drive: { ...c.drive, maxFileSizeMB: Number(e.target.value) || 150 },
                    }))
                  }
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/10"
                />
              </div>
            </div>

            {otherDevices.length > 0 && (
              <div className="pt-2 border-t border-white/10">
                <label className="flex items-center gap-1 text-slate-400 mb-1.5">
                  <Copy className="w-3.5 h-3.5" /> Copiar configuração de outra TV
                </label>
                <select
                  aria-label="Copiar configuração de outra TV"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) handleCopyFrom(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-sm"
                >
                  <option value="">Selecionar TV...</option>
                  {otherDevices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={async () => {
                  await sendRemoteCommand(device.id, 'unpair').catch(() => {});
                  await onDelete(device.id);
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white font-semibold cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Deslogar / Desvincular esta TV
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
