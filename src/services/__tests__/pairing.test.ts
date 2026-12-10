import { describe, it, expect } from 'vitest';
import { createDefaultDeviceConfig } from '../../types/models';
import { generatePairingCode } from '../pairing';
import { cloneDeviceConfig } from '../deviceConfig';

describe('pairing and per-TV config cloning', () => {
  it('generates 6-character unambiguous uppercase pairing codes', () => {
    for (let i = 0; i < 20; i++) {
      const code = generatePairingCode();
      expect(code).toMatch(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    }
  });

  it('deep-clones DeviceConfig so editing TV B never mutates TV A', () => {
    const tvA = createDefaultDeviceConfig();
    tvA.drive.folderUrl = 'https://drive.google.com/drive/folders/AAA';
    tvA.notices.push({ id: 'n1', title: 'TV A', body: 'Aviso A', durationSec: 10, enabled: true });

    const tvB = cloneDeviceConfig(tvA);
    tvB.drive.folderUrl = 'https://drive.google.com/drive/folders/BBB';
    tvB.notices[0].title = 'TV B';
    tvB.rss.feeds.push('https://uol.com.br/rss');

    expect(tvA.drive.folderUrl).toBe('https://drive.google.com/drive/folders/AAA');
    expect(tvA.notices[0].title).toBe('TV A');
    expect(tvA.rss.feeds).not.toContain('https://uol.com.br/rss');
  });
});
