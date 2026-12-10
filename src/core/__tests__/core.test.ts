import { describe, it, expect } from 'vitest';
import { createDefaultDeviceConfig, type DriveMediaItem, type NoticeItem, type RssItem, type WeatherData } from '../../types/models';
import { filterActiveNotices, buildSlideQueue } from '../scheduler';
import { isDataFresh } from '../staleData';
import { isWithinNightMode } from '../nightMode';

describe('core playback logic', () => {
  const now = Date.parse('2026-12-10T15:00:00Z');

  it('filters out disabled, future and expired notices', () => {
    const notices: NoticeItem[] = [
      { id: '1', title: 'Ativo', body: 'ok', durationSec: 10, enabled: true },
      { id: '2', title: 'Desativado', body: 'no', durationSec: 10, enabled: false },
      { id: '3', title: 'Futuro', body: 'no', durationSec: 10, enabled: true, startAt: '2026-12-11T00:00:00Z' },
      { id: '4', title: 'Expirado', body: 'no', durationSec: 10, enabled: true, expiresAt: '2026-12-09T23:59:59Z' },
      { id: '5', title: 'Janela valida', body: 'ok', durationSec: 10, enabled: true, startAt: '2026-12-10T00:00:00Z', expiresAt: '2026-12-11T00:00:00Z' },
    ];
    const active = filterActiveNotices(notices, now);
    expect(active.map((n) => n.id)).toEqual(['1', '5']);
  });

  it('interleaves utility/notice/news slides every N Drive items', () => {
    const config = createDefaultDeviceConfig();
    config.playback.interleaveEvery = 2;

    const media: DriveMediaItem[] = [1, 2, 3, 4].map((i) => ({
      id: `m${i}`,
      name: `img${i}.jpg`,
      mimeType: 'image/jpeg',
      kind: 'image',
      size: 1000,
      downloadUrl: `https://example.com/${i}.jpg`,
      localSrc: `file:///m${i}.jpg`,
    }));
    const notices: NoticeItem[] = [
      { id: 'n1', title: 'Aviso 1', body: 'Texto', durationSec: 10, enabled: true },
    ];
    const rss: RssItem[] = [
      { id: 'r1', title: 'Notícia 1', summary: 'Resumo', source: 'G1', imageUrl: null },
    ];
    const weather: WeatherData = {
      city: 'São Paulo',
      temperatureC: 26,
      feelsLikeC: 27,
      humidity: 60,
      weatherCode: 0,
      description: 'Céu limpo',
      minC: 19,
      maxC: 29,
      fetchedAt: now - 1000 * 60 * 30,
    };

    const queue = buildSlideQueue({ media, notices, rss, weather, quotes: [], config, nowMs: now });
    expect(queue.map((s) => s.kind)).toEqual(['image', 'image', 'notice', 'image', 'image', 'news', 'weather']);
  });

  it('omits stale weather (>12h) and stale RSS (>48h)', () => {
    const twelveHoursMs = 12 * 60 * 60 * 1000;
    const fortyEightHoursMs = 48 * 60 * 60 * 1000;
    expect(isDataFresh(now - twelveHoursMs + 60_000, 12, now)).toBe(true);
    expect(isDataFresh(now - twelveHoursMs - 60_000, 12, now)).toBe(false);
    expect(isDataFresh(now - fortyEightHoursMs - 60_000, 48, now)).toBe(false);
    expect(isDataFresh(null, 12, now)).toBe(false);
  });

  it('handles night mode windows both same-day and crossing midnight', () => {
    const midnightCross = { enabled: true, startTime: '22:00', endTime: '06:00', brightness: 0.02 };
    expect(isWithinNightMode(midnightCross, new Date(2026, 11, 10, 23, 30))).toBe(true);
    expect(isWithinNightMode(midnightCross, new Date(2026, 11, 10, 4, 15))).toBe(true);
    expect(isWithinNightMode(midnightCross, new Date(2026, 11, 10, 14, 0))).toBe(false);

    const sameDay = { enabled: true, startTime: '01:00', endTime: '05:00', brightness: 0.02 };
    expect(isWithinNightMode(sameDay, new Date(2026, 11, 10, 3, 0))).toBe(true);
    expect(isWithinNightMode(sameDay, new Date(2026, 11, 10, 23, 0))).toBe(false);
  });
});
