import { describe, it, expect } from 'vitest';
import { createDefaultDeviceConfig } from '../models';

describe('createDefaultDeviceConfig', () => {
  it('returns expected spec defaults', () => {
    const cfg = createDefaultDeviceConfig();
    expect(cfg.drive.imageDurationSec).toBe(10);
    expect(cfg.drive.maxFileSizeMB).toBe(150);
    expect(cfg.playback.interleaveEvery).toBe(2);
    expect(cfg.playback.maxCacheMB).toBe(500);
    expect(cfg.nightMode.brightness).toBe(0.02);
  });

  it('returns independent deep copies', () => {
    const a = createDefaultDeviceConfig();
    const b = createDefaultDeviceConfig();
    a.notices.push({
      id: 'n1',
      title: 'Aviso',
      body: 'Teste',
      durationSec: 10,
      enabled: true,
    });
    expect(b.notices).toHaveLength(0);
  });
});
