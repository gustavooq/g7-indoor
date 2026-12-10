import { describe, it, expect, vi } from 'vitest';
import { syncMediaCache, type CacheFsAdapter, type CacheManifest } from '../mediaCache';
import type { DriveMediaItem } from '../../types/models';

function createMockFs(initialManifest: CacheManifest = {}, downloadSizes: Record<string, number> = {}) {
  let manifest = { ...initialManifest };
  const files = new Map<string, number>();
  for (const [id, entry] of Object.entries(initialManifest)) {
    files.set(entry.fileName, entry.size);
  }

  const adapter: CacheFsAdapter = {
    isNative: true,
    loadManifest: vi.fn(async () => ({ ...manifest })),
    saveManifest: vi.fn(async (m) => {
      manifest = { ...m };
    }),
    downloadToTemp: vi.fn(async (_url, tmpName) => {
      const id = tmpName.replace(/\.tmp$/, '');
      const size = downloadSizes[id] ?? 1024;
      files.set(tmpName, size);
    }),
    statSize: vi.fn(async (fileName) => files.get(fileName) ?? null),
    renameFile: vi.fn(async (from, to) => {
      const s = files.get(from);
      files.delete(from);
      if (s !== undefined) files.set(to, s);
    }),
    deleteFile: vi.fn(async (fileName) => {
      files.delete(fileName);
    }),
    toWebViewSrc: vi.fn(async (fileName) => `capacitor://localhost/_capacitor_file_/media/${fileName}`),
  };

  return { adapter, files };
}

describe('syncMediaCache', () => {
  it('skips unchanged files, rejects corrupted partial .tmp downloads, removes orphans and enforces maxCacheMB', async () => {
    const existingItem: DriveMediaItem = {
      id: 'keep1',
      name: 'keep.jpg',
      mimeType: 'image/jpeg',
      kind: 'image',
      size: 10 * 1024 * 1024,
      md5Checksum: 'md5-keep',
      downloadUrl: 'https://drive.test/keep1',
    };
    const corruptItem: DriveMediaItem = {
      id: 'corrupt1',
      name: 'video.mp4',
      mimeType: 'video/mp4',
      kind: 'video',
      size: 20 * 1024 * 1024,
      md5Checksum: 'md5-corrupt',
      downloadUrl: 'https://drive.test/corrupt1',
    };
    const overCapItem: DriveMediaItem = {
      id: 'big1',
      name: 'big.mp4',
      mimeType: 'video/mp4',
      kind: 'video',
      size: 30 * 1024 * 1024,
      md5Checksum: 'md5-big',
      downloadUrl: 'https://drive.test/big1',
    };

    const { adapter } = createMockFs(
      {
        keep1: { fileName: 'keep1.jpg', size: 10 * 1024 * 1024, checksum: 'md5-keep' },
        orphan1: { fileName: 'orphan1.jpg', size: 5 * 1024 * 1024, checksum: 'md5-old' },
      },
      {
        corrupt1: 5 * 1024 * 1024, // truncated download!
        big1: 30 * 1024 * 1024,
      }
    );

    const res = await syncMediaCache([existingItem, corruptItem, overCapItem], 35, adapter);

    // keep1 reused without re-download
    expect(res.localItems.map((i) => i.id)).toEqual(['keep1']);
    expect(res.localItems[0].localSrc).toContain('keep1.jpg');
    // orphan deleted + corrupt .tmp deleted
    expect(adapter.deleteFile).toHaveBeenCalledWith('orphan1.jpg');
    expect(adapter.deleteFile).toHaveBeenCalledWith('corrupt1.tmp');
    expect(res.warnings.length).toBeGreaterThanOrEqual(2);
    expect(res.cacheUsedMB).toBe(10);
  });
});
