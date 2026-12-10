import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import type { DriveMediaItem } from '../types/models';

const MEDIA_DIR = 'media';
const MANIFEST_KEY = 'midia_cache_manifest_v1';

export interface CacheManifestEntry {
  fileName: string;
  size: number;
  checksum: string;
}

export type CacheManifest = Record<string, CacheManifestEntry>;

export interface CacheFsAdapter {
  isNative: boolean;
  loadManifest(): Promise<CacheManifest>;
  saveManifest(manifest: CacheManifest): Promise<void>;
  downloadToTemp(url: string, tmpName: string): Promise<void>;
  statSize(fileName: string): Promise<number | null>;
  renameFile(from: string, to: string): Promise<void>;
  deleteFile(fileName: string): Promise<void>;
  toWebViewSrc(fileName: string): Promise<string>;
}

function getExtension(item: DriveMediaItem): string {
  const dot = item.name.lastIndexOf('.');
  if (dot !== -1 && dot < item.name.length - 1) {
    return item.name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  }
  return item.kind === 'video' ? 'mp4' : 'jpg';
}

function createCapacitorFsAdapter(): CacheFsAdapter {
  return {
    isNative: Capacitor.isNativePlatform(),
    async loadManifest() {
      const { value } = await Preferences.get({ key: MANIFEST_KEY });
      if (!value) return {};
      try {
        return JSON.parse(value) as CacheManifest;
      } catch {
        return {};
      }
    },
    async saveManifest(manifest) {
      await Preferences.set({ key: MANIFEST_KEY, value: JSON.stringify(manifest) });
    },
    async downloadToTemp(url, tmpName) {
      await Filesystem.mkdir({ path: MEDIA_DIR, directory: Directory.Data, recursive: true }).catch(() => {});
      await CapacitorHttp.downloadFile({
        url,
        filePath: `${MEDIA_DIR}/${tmpName}`,
        fileDirectory: Directory.Data,
      });
    },
    async statSize(fileName) {
      try {
        const st = await Filesystem.stat({ path: `${MEDIA_DIR}/${fileName}`, directory: Directory.Data });
        return st.size;
      } catch {
        return null;
      }
    },
    async renameFile(from, to) {
      await Filesystem.rename({
        from: `${MEDIA_DIR}/${from}`,
        to: `${MEDIA_DIR}/${to}`,
        directory: Directory.Data,
      });
    },
    async deleteFile(fileName) {
      await Filesystem.deleteFile({ path: `${MEDIA_DIR}/${fileName}`, directory: Directory.Data }).catch(() => {});
    },
    async toWebViewSrc(fileName) {
      const uri = await Filesystem.getUri({ path: `${MEDIA_DIR}/${fileName}`, directory: Directory.Data });
      return Capacitor.convertFileSrc(uri.uri);
    },
  };
}

export async function syncMediaCache(
  items: DriveMediaItem[],
  maxCacheMB: number,
  fsAdapter: CacheFsAdapter = createCapacitorFsAdapter()
): Promise<{ localItems: DriveMediaItem[]; cacheUsedMB: number; warnings: string[] }> {
  if (!fsAdapter.isNative) {
    return {
      localItems: items.map((i) => ({ ...i, localSrc: i.downloadUrl })),
      cacheUsedMB: 0,
      warnings: [],
    };
  }

  const manifest = await fsAdapter.loadManifest();
  const warnings: string[] = [];
  const wantedIds = new Set(items.map((i) => i.id));

  // 1. Delete orphaned files removed from this TV's config
  for (const [id, entry] of Object.entries(manifest)) {
    if (!wantedIds.has(id)) {
      await fsAdapter.deleteFile(entry.fileName);
      delete manifest[id];
    }
  }

  const maxBytes = Math.max(1, maxCacheMB) * 1024 * 1024;
  let usedBytes = Object.values(manifest).reduce((acc, e) => acc + e.size, 0);
  const localItems: DriveMediaItem[] = [];

  // 2. Sync each wanted item atomically
  for (const item of items) {
    const checksum = item.md5Checksum || item.modifiedTime || String(item.size);
    const existing = manifest[item.id];

    if (existing && existing.checksum === checksum) {
      const stat = await fsAdapter.statSize(existing.fileName);
      if (stat !== null && (item.size === 0 || stat === item.size)) {
        const localSrc = await fsAdapter.toWebViewSrc(existing.fileName);
        localItems.push({ ...item, localSrc });
        continue;
      }
    }

    if (item.size > 0 && usedBytes + item.size > maxBytes) {
      warnings.push(`Limite de cache (${maxCacheMB}MB) atingido ao baixar ${item.name}`);
      continue;
    }

    const ext = getExtension(item);
    const tmpName = `${item.id}.tmp`;
    const finalName = `${item.id}.${ext}`;

    try {
      await fsAdapter.downloadToTemp(item.downloadUrl, tmpName);
      const downloadedSize = await fsAdapter.statSize(tmpName);
      if (downloadedSize === null || (item.size > 0 && downloadedSize !== item.size)) {
        await fsAdapter.deleteFile(tmpName);
        warnings.push(`Download incompleto descartado: ${item.name}`);
        continue;
      }

      if (existing) {
        usedBytes -= existing.size;
        await fsAdapter.deleteFile(existing.fileName);
      }

      await fsAdapter.renameFile(tmpName, finalName);
      manifest[item.id] = { fileName: finalName, size: downloadedSize, checksum };
      usedBytes += downloadedSize;

      const localSrc = await fsAdapter.toWebViewSrc(finalName);
      localItems.push({ ...item, localSrc });
    } catch {
      await fsAdapter.deleteFile(tmpName);
      warnings.push(`Falha ao baixar ${item.name}`);
    }
  }

  await fsAdapter.saveManifest(manifest);

  return {
    localItems,
    cacheUsedMB: Math.round(usedBytes / (1024 * 1024)),
    warnings,
  };
}
