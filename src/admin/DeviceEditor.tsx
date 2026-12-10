import { useEffect, useState } from 'react';
import { Plus, Trash2, Save, Search, Copy } from 'lucide-react';
import type { DeviceConfig, DeviceDoc, NoticeItem } from '../types/models';
import { cloneDeviceConfig } from '../services/deviceConfig';
import { searchCities } from '../services/weather';

interface Props {
  device: DeviceDoc;
  otherDevices: DeviceDoc[];
  onSave: (deviceId: string, name: string, config: DeviceConfig) => Promise<void>;
  onDelete: (deviceId: string) => Promise<void>;
}

export function DeviceEditor({ device, otherDevices, onSave, onDelete }: Props) {
  const [name, setName] = useState(device.name);
  const [config, setConfig] = useState<DeviceConfig>(() => cloneDeviceConfig(device.config));
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [cityQuery, setCityQuery] = useState(device.config.weather.city);
  const [cityResults, setCityResults] = useState<
    Array<{ name: string; admin1?: string; country: string; lat: number; lon: number }>
  >([]);

  useEffect(() => {
    setName(device.name);
    setConfig(cloneDeviceConfig(device.config));
    setCityQuery(device.config.weather.city);
    setCityResults([]);
  }, [device.id]);

  const handleCopyFrom = (sourceId: string) => {
    const src = otherDevices.find((d) => d.id === sourceId);
    if (!src) return;
    setConfig(cloneDeviceConfig(src.config));
    setCityQuery(src.config.weather.city);
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg('');
    try {
      await onSave(device.id, name, config);
      setSavedMsg('Configuração salva e enviada para esta TV!');
      window.setTimeout(() => setSavedMsg(''), 3500);
    } finally {
      setSaving(false);
    }
  };

  const addNotice = () => {
    const item: NoticeItem = {
      id: `notice-${Date.now()}`,
      title: 'Novo Aviso',
      body: '',
      accentColor: '#0284c7',
      durationSec: 10,
      enabled: true,
    };
    setConfig((c) => ({ ...c, notices: [...c.notices, item] }));
  };

  const handleSearchCity = async () => {
    const res = await searchCities(cityQuery);
    setCityResults(res);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-white/10 rounded-2xl p-5">
        <div className="flex-1 min-w-[220px]">
          <label className="block text-xs text-slate-400 mb-1">Nome desta TV / Tablet</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-lg font-semibold"
          />
        </div>

        {otherDevices.length > 0 && (
          <div>
            <label className="flex items-center gap-1 text-xs text-slate-400 mb-1">
              <Copy className="w-3 h-3" /> Copiar configuração de outra TV
            </label>
            <select
              aria-label="Copiar configuração de outra TV"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handleCopyFrom(e.target.value);
              }}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-sm"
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

        <div className="flex items-center gap-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : 'Salvar Alterações'}
          </button>
          <button
            onClick={() => onDelete(device.id)}
            title="Remover esta TV"
            className="p-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-sm">
          {savedMsg}
        </div>
      )}

      {/* Google Drive (per TV) */}
      <section className="bg-slate-900 border border-white/10 rounded-2xl p-5 space-y-4">
        <h3 className="text-lg font-bold">Mídias do Google Drive (só para esta TV)</h3>
        <div>
          <label className="block text-sm text-slate-300 mb-1">
            Link da pasta pública do Google Drive
          </label>
          <input
            aria-label="Link da pasta pública do Google Drive"
            value={config.drive.folderUrl}
            onChange={(e) =>
              setConfig((c) => ({ ...c, drive: { ...c.drive, folderUrl: e.target.value } }))
            }
            placeholder="https://drive.google.com/drive/folders/..."
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm text-slate-300 mb-1">
            Links individuais de arquivos públicos (um por linha)
          </label>
          <textarea
            rows={3}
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
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-sm font-mono"
          />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Duração imagem (s)</label>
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
            <label className="block text-xs text-slate-400 mb-1">Intercalar a cada N mídias</label>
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
          <div>
            <label className="block text-xs text-slate-400 mb-1">Limite por arquivo (MB)</label>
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
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Teto do cache local (MB)</label>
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
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10"
            />
          </div>
        </div>
      </section>

      {/* Avisos rápidos */}
      <section className="bg-slate-900 border border-white/10 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">Avisos Rápidos</h3>
          <button
            onClick={addNotice}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Adicionar Aviso
          </button>
        </div>
        {config.notices.length === 0 && (
          <p className="text-sm text-slate-400">Nenhum aviso cadastrado para esta TV.</p>
        )}
        <div className="space-y-3">
          {config.notices.map((n, idx) => (
            <div key={n.id} className="bg-slate-950 border border-white/10 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-3">
                <input
                  value={n.title}
                  onChange={(e) => {
                    const next = [...config.notices];
                    next[idx] = { ...n, title: e.target.value };
                    setConfig((c) => ({ ...c, notices: next }));
                  }}
                  placeholder="Título do aviso"
                  className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-white/10 font-semibold"
                />
                <label className="flex items-center gap-2 text-xs">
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
                <button
                  onClick={() =>
                    setConfig((c) => ({
                      ...c,
                      notices: c.notices.filter((item) => item.id !== n.id),
                    }))
                  }
                  className="p-2 rounded-lg text-rose-400 hover:bg-rose-500/20 cursor-pointer"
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
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-sm"
              />
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-slate-400">Início (opcional)</span>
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
                  <span className="text-slate-400">Expira em (opcional)</span>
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

      {/* RSS + Clima + Cotações */}
      <div className="grid md:grid-cols-2 gap-6">
        <section className="bg-slate-900 border border-white/10 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">Notícias do Dia (RSS)</h3>
            <input
              type="checkbox"
              checked={config.rss.enabled}
              onChange={(e) =>
                setConfig((c) => ({ ...c, rss: { ...c.rss, enabled: e.target.checked } }))
              }
            />
          </div>
          <textarea
            rows={3}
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
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-400">Máx. notícias no ciclo</span>
              <input
                type="number"
                min={1}
                max={20}
                value={config.rss.maxItems}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, rss: { ...c.rss, maxItems: Number(e.target.value) || 6 } }))
                }
                className="w-full mt-1 px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10"
              />
            </div>
            <div>
              <span className="text-slate-400">Duração por card (s)</span>
              <input
                type="number"
                min={5}
                value={config.rss.durationSec}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, rss: { ...c.rss, durationSec: Number(e.target.value) || 12 } }))
                }
                className="w-full mt-1 px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10"
              />
            </div>
          </div>
        </section>

        <section className="bg-slate-900 border border-white/10 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">Clima (Open-Meteo)</h3>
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
            Atual: <strong>{config.weather.city}</strong> ({config.weather.lat.toFixed(2)}, {config.weather.lon.toFixed(2)})
          </div>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between">
            <span className="text-sm font-semibold">Exibir Cotações (Dólar, Euro, BTC)</span>
            <input
              type="checkbox"
              checked={config.quotes.enabled}
              onChange={(e) =>
                setConfig((c) => ({ ...c, quotes: { ...c.quotes, enabled: e.target.checked } }))
              }
            />
          </div>
        </section>
      </div>

      {/* Overlay (Relógio/QR) + Modo Noturno */}
      <div className="grid md:grid-cols-2 gap-6">
        <section className="bg-slate-900 border border-white/10 rounded-2xl p-5 space-y-3 text-sm">
          <h3 className="text-lg font-bold">Relógio e QR Code</h3>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={config.overlay.showClock}
              onChange={(e) =>
                setConfig((c) => ({ ...c, overlay: { ...c.overlay, showClock: e.target.checked } }))
              }
            />
            Mostrar relógio e data discretos no canto
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={config.overlay.qrEnabled}
              onChange={(e) =>
                setConfig((c) => ({ ...c, overlay: { ...c.overlay, qrEnabled: e.target.checked } }))
              }
            />
            Mostrar QR Code no canto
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
        </section>

        <section className="bg-slate-900 border border-white/10 rounded-2xl p-5 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">Modo Noturno (Brilho Reduzido)</h3>
            <input
              type="checkbox"
              checked={config.nightMode.enabled}
              onChange={(e) =>
                setConfig((c) => ({ ...c, nightMode: { ...c.nightMode, enabled: e.target.checked } }))
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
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
        </section>
      </div>
    </div>
  );
}
