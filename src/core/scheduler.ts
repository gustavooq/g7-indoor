import type {
  DeviceConfig,
  DriveMediaItem,
  NoticeItem,
  QuoteItem,
  RssItem,
  SlideItem,
  WeatherData,
} from '../types/models';
import { isDataFresh } from './staleData';

export function filterActiveNotices(notices: NoticeItem[], nowMs: number): NoticeItem[] {
  return notices.filter((n) => {
    if (!n.enabled) return false;
    if (n.startAt) {
      const start = Date.parse(n.startAt);
      if (!Number.isNaN(start) && nowMs < start) return false;
    }
    if (n.expiresAt) {
      const end = Date.parse(n.expiresAt);
      if (!Number.isNaN(end) && nowMs > end) return false;
    }
    return true;
  });
}

export interface BuildQueueParams {
  media: DriveMediaItem[];
  notices: NoticeItem[];
  rss: RssItem[];
  rssFetchedAt?: number | null;
  weather: WeatherData | null;
  quotes: QuoteItem[];
  config: DeviceConfig;
  nowMs: number;
}

export function buildSlideQueue(params: BuildQueueParams): SlideItem[] {
  const { media, notices, rss, rssFetchedAt, weather, quotes, config, nowMs } = params;

  const activeNotices = filterActiveNotices(notices, nowMs);

  // Urgent / Pinned notice mode: locks screen on pinned notice(s)
  const pinnedNotices = activeNotices.filter((n) => n.pinned);
  if (pinnedNotices.length > 0) {
    return pinnedNotices.map((n) => ({
      kind: 'notice',
      id: `notice-${n.id}`,
      notice: n,
      durationSec: Math.max(5, n.durationSec || 10),
    }));
  }

  let orderedMedia = [...media];
  if (config.playback.order === 'shuffle' && orderedMedia.length > 1) {
    orderedMedia = orderedMedia.sort(() => Math.random() - 0.5);
  }

  const mediaSlides: SlideItem[] = orderedMedia.map((m) =>
    m.kind === 'video'
      ? { kind: 'video', id: `video-${m.id}`, src: m.localSrc || m.downloadUrl, name: m.name }
      : {
          kind: 'image',
          id: `image-${m.id}`,
          src: m.localSrc || m.downloadUrl,
          name: m.name,
          durationSec: Math.max(3, config.drive.imageDurationSec || 10),
        }
  );

  const interleavePool: SlideItem[] = [];

  for (const n of activeNotices) {
    interleavePool.push({
      kind: 'notice',
      id: `notice-${n.id}`,
      notice: n,
      durationSec: Math.max(3, n.durationSec || 10),
    });
  }

  const rssFresh =
    rssFetchedAt === undefined ? true : isDataFresh(rssFetchedAt, 48, nowMs);
  if (config.rss.enabled && rssFresh && rss.length > 0) {
    for (const item of rss.slice(0, config.rss.maxItems || 6)) {
      interleavePool.push({
        kind: 'news',
        id: `news-${item.id}`,
        item,
        durationSec: Math.max(5, config.rss.durationSec || 12),
      });
    }
  }

  if (config.weather.enabled && weather && isDataFresh(weather.fetchedAt, 12, nowMs)) {
    interleavePool.push({
      kind: 'weather',
      id: 'weather-main',
      weather,
      durationSec: Math.max(5, config.weather.durationSec || 10),
    });
  }

  if (
    config.quotes.enabled &&
    quotes.length > 0 &&
    isDataFresh(quotes[0].fetchedAt, 12, nowMs)
  ) {
    interleavePool.push({
      kind: 'quotes',
      id: 'quotes-main',
      quotes,
      durationSec: Math.max(5, config.quotes.durationSec || 10),
    });
  }

  if (mediaSlides.length === 0) return interleavePool;
  if (interleavePool.length === 0) return mediaSlides;

  const step = Math.max(1, config.playback.interleaveEvery || 2);
  const result: SlideItem[] = [];
  let poolIdx = 0;

  for (let i = 0; i < mediaSlides.length; i++) {
    result.push(mediaSlides[i]);
    if ((i + 1) % step === 0 && poolIdx < interleavePool.length) {
      result.push(interleavePool[poolIdx++]);
    }
  }

  while (poolIdx < interleavePool.length) {
    result.push(interleavePool[poolIdx++]);
  }

  return result;
}
