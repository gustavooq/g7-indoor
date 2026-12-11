import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  createDefaultDeviceConfig,
  type DeviceDoc,
  type DriveMediaItem,
  type QuoteItem,
  type RssItem,
  type WeatherData,
} from '../types/models';
import { buildSlideQueue } from '../core/scheduler';
import { isWithinNightMode } from '../core/nightMode';
import { fetchDriveMediaList } from '../services/drive';
import { syncMediaCache } from '../services/mediaCache';
import { fetchRssFeeds } from '../services/rss';
import { fetchWeather } from '../services/weather';
import { fetchQuotes } from '../services/quotes';
import {
  createPairingRequest,
  ensurePlayerAuth,
  subscribePairingStatus,
} from '../services/pairing';
import {
  clearCachedDeviceDoc,
  loadCachedDeviceDoc,
  subscribeDeviceConfig,
} from '../services/deviceConfig';
import { startPresenceHeartbeat } from '../services/presence';
import {
  canDrawOverlays,
  getFreeStorageMB,
  requestOverlayPermission,
  setScreenBrightness,
} from '../native/kiosk';
import { SlideRenderer } from './SlideRenderer';
import { OverlayBar } from './OverlayBar';
import { PairingScreen } from './PairingScreen';
import { HiddenMenu } from './HiddenMenu';

export function PlayerApp() {
  const [deviceDoc, setDeviceDoc] = useState<DeviceDoc | null>(null);
  const [pairingCode, setPairingCode] = useState<string>('');
  const [media, setMedia] = useState<DriveMediaItem[]>([]);
  const [rss, setRss] = useState<RssItem[]>([]);
  const [rssFetchedAt, setRssFetchedAt] = useState<number | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [slideIdx, setSlideIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [nightActive, setNightActive] = useState(false);
  const [overlayPerm, setOverlayPerm] = useState(true);

  const statsRef = useRef({
    lastSync: 0,
    freeStorageMB: 0,
    cacheUsedMB: 0,
    currentSlide: 'Aguardando...',
    warnings: [] as string[],
  });
  const tapCountRef = useRef({ count: 0, lastAt: 0 });
  const lastCmdRef = useRef<number>(Date.now());

  // Bootstrap auth + cached config + Netflix-style pairing flow
  useEffect(() => {
    let unsubDevice = () => {};
    let unsubPairing = () => {};
    let cancelled = false;

    const attachDeviceListener = (deviceId: string) => {
      unsubDevice();
      unsubDevice = subscribeDeviceConfig(deviceId, (docData) => {
        if (cancelled) return;
        if (docData) {
          setDeviceDoc(docData);
          setPairingCode('');
        } else {
          // Device was deleted from Admin Panel -> go back to pairing
          clearCachedDeviceDoc().catch(() => {});
          setDeviceDoc(null);
          startPairing();
        }
      });
    };

    const startPairing = async () => {
      try {
        const { deviceId, playerUid } = await ensurePlayerAuth();
        if (cancelled || !isFirebaseConfigured()) return;
        const code = await createPairingRequest(deviceId, playerUid);
        if (cancelled) return;
        setPairingCode(code);
        unsubPairing();
        unsubPairing = subscribePairingStatus(code, (pairedDeviceId) => {
          if (cancelled) return;
          unsubPairing();
          attachDeviceListener(pairedDeviceId);
        });
      } catch (err) {
        console.error('Erro ao gerar código de pareamento:', err);
      }
    };

    (async () => {
      setOverlayPerm(await canDrawOverlays());
      const cached = await loadCachedDeviceDoc();
      if (cached && !cancelled) {
        setDeviceDoc(cached);
        await ensurePlayerAuth();
        if (!cancelled && isFirebaseConfigured()) {
          attachDeviceListener(cached.id);
        }
        return;
      }

      if (!cancelled && isFirebaseConfigured()) {
        await startPairing();
      }
    })();

    return () => {
      cancelled = true;
      unsubDevice();
      unsubPairing();
    };
  }, []);

  // Content sync (Drive + RSS + Weather + Quotes)
  const syncAllContent = useCallback(async (docData: DeviceDoc) => {
    const cfg = docData.config;
    const warnings: string[] = [];

    try {
      const driveRes = await fetchDriveMediaList(
        cfg.drive.folderUrl,
        cfg.drive.fileLinks,
        docData.driveApiKey || '',
        cfg.drive.maxFileSizeMB
      );
      warnings.push(...driveRes.warnings);

      const uploadedAsDrive: DriveMediaItem[] = (cfg.uploadedMedia || []).map((u) => ({
        id: u.id,
        name: u.name,
        mimeType: u.kind === 'video' ? 'video/mp4' : 'image/jpeg',
        kind: u.kind,
        size: u.size,
        modifiedTime: String(u.uploadedAt),
        downloadUrl: u.url,
      }));

      const cacheRes = await syncMediaCache(
        [...uploadedAsDrive, ...driveRes.items],
        cfg.playback.maxCacheMB
      );
      warnings.push(...cacheRes.warnings);
      setMedia(cacheRes.localItems);
      statsRef.current.cacheUsedMB = cacheRes.cacheUsedMB;
    } catch {
      warnings.push('Falha ao sincronizar mídias.');
    }

    if (cfg.rss.enabled && cfg.rss.feeds.length > 0) {
      try {
        const items = await fetchRssFeeds(cfg.rss.feeds, cfg.rss.maxItems);
        if (items.length > 0) {
          setRss(items);
          setRssFetchedAt(Date.now());
        }
      } catch {
        // keep cached RSS
      }
    }

    if (cfg.weather.enabled && cfg.weather.city) {
      try {
        const w = await fetchWeather(cfg.weather.city, cfg.weather.lat, cfg.weather.lon);
        setWeather(w);
      } catch {
        // keep cached weather
      }
    }

    if (cfg.quotes.enabled && cfg.quotes.currencies.length > 0) {
      try {
        const q = await fetchQuotes(cfg.quotes.currencies);
        if (q.length > 0) setQuotes(q);
      } catch {
        // keep cached quotes
      }
    }

    statsRef.current.freeStorageMB = await getFreeStorageMB();
    statsRef.current.lastSync = Date.now();
    statsRef.current.warnings = warnings;
  }, []);

  useEffect(() => {
    if (!deviceDoc) return;
    syncAllContent(deviceDoc);
    const refreshMs = Math.max(15, deviceDoc.config.rss.refreshMinutes || 60) * 60 * 1000;
    const timer = window.setInterval(() => syncAllContent(deviceDoc), refreshMs);
    return () => window.clearInterval(timer);
  }, [deviceDoc, syncAllContent]);

  // Handle remote commands (sync / reload / clear_cache)
  useEffect(() => {
    const cmd = deviceDoc?.pendingCommand;
    if (!cmd || cmd.issuedAt <= lastCmdRef.current) return;
    lastCmdRef.current = cmd.issuedAt;
    if (cmd.type === 'reload') {
      window.location.reload();
    } else if (cmd.type === 'clear_cache' && deviceDoc) {
      syncMediaCache([], deviceDoc.config.playback.maxCacheMB).then(() =>
        syncAllContent(deviceDoc)
      );
    } else if (cmd.type === 'sync' && deviceDoc) {
      syncAllContent(deviceDoc);
    }
  }, [deviceDoc?.pendingCommand?.issuedAt]);

  // RTDB presence
  useEffect(() => {
    if (!deviceDoc || !isFirebaseConfigured()) return;
    return startPresenceHeartbeat(
      deviceDoc.id,
      deviceDoc.ownerUid,
      deviceDoc.playerUid,
      () => statsRef.current
    );
  }, [deviceDoc?.id, deviceDoc?.ownerUid, deviceDoc?.playerUid]);

  // Night mode + daily 03:30 WebView memory reload
  useEffect(() => {
    const check = () => {
      const now = new Date();
      if (now.getHours() === 3 && now.getMinutes() === 30) {
        window.location.reload();
        return;
      }
      if (!deviceDoc) return;
      const inNight = isWithinNightMode(deviceDoc.config.nightMode, now);
      setNightActive(inNight);
      setScreenBrightness(inNight ? deviceDoc.config.nightMode.brightness : -1);
    };
    check();
    const t = window.setInterval(check, 60_000);
    return () => window.clearInterval(t);
  }, [deviceDoc]);

  // Remote control (Enter/OK long-press or 'm') to open hidden menu
  useEffect(() => {
    let holdTimer: number | null = null;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'm' || e.key === 'M') {
        setMenuOpen((v) => !v);
      }
      if (e.key === 'Enter' && !holdTimer) {
        holdTimer = window.setTimeout(() => setMenuOpen(true), 2500);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && holdTimer) {
        window.clearTimeout(holdTimer);
        holdTimer = null;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const queue = useMemo(() => {
    if (!deviceDoc) return [];
    return buildSlideQueue({
      media,
      notices: deviceDoc.config.notices,
      rss,
      rssFetchedAt,
      weather,
      quotes,
      config: deviceDoc.config,
      nowMs: Date.now(),
    });
  }, [deviceDoc, media, rss, rssFetchedAt, weather, quotes]);

  const activeSlide = queue.length > 0 ? queue[slideIdx % queue.length] : null;

  useEffect(() => {
    if (activeSlide) {
      statsRef.current.currentSlide = activeSlide.kind;
    }
  }, [activeSlide?.id]);

  const handleCornerTap = () => {
    const now = Date.now();
    if (now - tapCountRef.current.lastAt > 2000) {
      tapCountRef.current = { count: 1, lastAt: now };
    } else {
      tapCountRef.current.count += 1;
      tapCountRef.current.lastAt = now;
      if (tapCountRef.current.count >= 5) {
        tapCountRef.current.count = 0;
        setMenuOpen(true);
      }
    }
  };

  const startDemo = () => {
    const cfg = createDefaultDeviceConfig();
    cfg.notices = [
      {
        id: 'demo-1',
        title: 'Bem-vindo ao Mídia Indoor!',
        body: 'Este é o modo demonstração. Configure o Firebase (.env) para gerenciar cada TV pelo Painel Web.',
        durationSec: 10,
        enabled: true,
      },
    ];
    setDeviceDoc({
      id: 'demo-tv',
      ownerUid: 'demo',
      playerUid: 'demo',
      name: 'TV Demonstração',
      config: cfg,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  };

  if (!deviceDoc) {
    return (
      <PairingScreen
        code={pairingCode}
        firebaseReady={isFirebaseConfigured()}
        onDemoMode={startDemo}
      />
    );
  }

  const rotation = deviceDoc.config.playback.rotationDeg || 0;
  const rotationStyle =
    rotation === 90 || rotation === 270
      ? {
          width: '100vh',
          height: '100vw',
          transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
          position: 'fixed' as const,
          top: '50%',
          left: '50%',
        }
      : rotation === 180
        ? { transform: 'rotate(180deg)' }
        : undefined;

  return (
    <div
      className="relative w-full h-full bg-black overflow-hidden select-none"
      style={rotationStyle}
    >
      {/* Hidden 5-tap trigger in top-left corner for tablets */}
      <div
        onClick={handleCornerTap}
        className="fixed top-0 left-0 w-24 h-24 z-30"
      />

      {activeSlide ? (
        <SlideRenderer
          key={activeSlide.id}
          slide={activeSlide}
          fitMode={deviceDoc.config.playback.fitMode}
          videoMuted={deviceDoc.config.playback.videoMuted}
          onComplete={() => setSlideIdx((i) => i + 1)}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-10 text-center">
          <p className="text-3xl font-semibold text-white mb-2">{deviceDoc.name}</p>
          <p className="text-xl">Nenhum conteúdo ativo ainda. Adicione mídias, avisos ou RSS no Painel Web.</p>
        </div>
      )}

      <OverlayBar overlay={deviceDoc.config.overlay} />

      {nightActive && (
        <div className="fixed inset-0 z-25 bg-black/85 pointer-events-none" />
      )}

      {menuOpen && (
        <HiddenMenu
          deviceName={deviceDoc.name}
          deviceId={deviceDoc.id}
          freeStorageMB={statsRef.current.freeStorageMB}
          cacheUsedMB={statsRef.current.cacheUsedMB}
          warnings={statsRef.current.warnings}
          overlayPermission={overlayPerm}
          onSyncNow={() => {
            syncAllContent(deviceDoc);
            setMenuOpen(false);
          }}
          onRequestOverlay={() => requestOverlayPermission()}
          onUnpair={async () => {
            await clearCachedDeviceDoc();
            setDeviceDoc(null);
            setMenuOpen(false);
          }}
          onClose={() => setMenuOpen(false)}
        />
      )}
    </div>
  );
}
