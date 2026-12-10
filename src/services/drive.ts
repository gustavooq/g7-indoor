import type { DriveMediaItem } from '../types/models';
import { httpGetJson } from './http';

const REJECTED_EXTENSIONS = ['.mkv', '.mov', '.avi', '.wmv', '.flv'];

export interface RawDriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  md5Checksum?: string;
  modifiedTime?: string;
}

export function extractDriveId(url: string): { type: 'folder' | 'file'; id: string } | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) return { type: 'folder', id: folderMatch[1] };

  const fileMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) return { type: 'file', id: fileMatch[1] };

  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch) return { type: 'file', id: idParamMatch[1] };

  return null;
}

export function buildDriveDownloadUrl(fileId: string, apiKey: string): string {
  if (apiKey) {
    return `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&key=${encodeURIComponent(apiKey)}`;
  }
  return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
}

export function filterDriveFiles(
  rawFiles: RawDriveFile[],
  apiKey: string,
  maxFileSizeMB: number
): { items: DriveMediaItem[]; warnings: string[] } {
  const items: DriveMediaItem[] = [];
  const warnings: string[] = [];
  const maxBytes = maxFileSizeMB * 1024 * 1024;

  for (const f of rawFiles) {
    const lowerName = (f.name || '').toLowerCase();
    if (REJECTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
      warnings.push(`Formato não suportado ignorado: ${f.name}`);
      continue;
    }

    const isImage = f.mimeType?.startsWith('image/');
    const isVideo = f.mimeType?.startsWith('video/');
    if (!isImage && !isVideo) continue;

    const sizeBytes = Number(f.size || 0);
    if (sizeBytes > maxBytes) {
      const mb = Math.round(sizeBytes / (1024 * 1024));
      warnings.push(`Arquivo acima do limite (${mb}MB > ${maxFileSizeMB}MB): ${f.name}`);
      continue;
    }

    items.push({
      id: f.id,
      name: f.name,
      mimeType: f.mimeType,
      kind: isVideo ? 'video' : 'image',
      size: sizeBytes,
      md5Checksum: f.md5Checksum,
      modifiedTime: f.modifiedTime,
      downloadUrl: buildDriveDownloadUrl(f.id, apiKey),
    });
  }

  return { items, warnings };
}

export async function fetchDriveMediaList(
  folderUrl: string,
  fileLinks: string[],
  apiKey: string,
  maxFileSizeMB: number
): Promise<{ items: DriveMediaItem[]; warnings: string[] }> {
  const rawFiles: RawDriveFile[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();

  const folderRef = extractDriveId(folderUrl);
  if (folderRef && folderRef.type === 'folder') {
    if (!apiKey) {
      warnings.push('Configure a chave gratuita da Google Drive API no painel para listar pastas públicas.');
    } else {
      const q = encodeURIComponent(`'${folderRef.id}' in parents and trashed = false`);
      const fields = encodeURIComponent('files(id,name,mimeType,size,md5Checksum,modifiedTime)');
      const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&orderBy=name&pageSize=100&key=${encodeURIComponent(apiKey)}`;
      const data = await httpGetJson<{ files?: RawDriveFile[] }>(url);
      for (const f of data.files || []) {
        if (!seen.has(f.id)) {
          seen.add(f.id);
          rawFiles.push(f);
        }
      }
    }
  }

  for (const link of fileLinks) {
    const ref = extractDriveId(link);
    if (!ref || ref.type !== 'file' || seen.has(ref.id)) continue;
    seen.add(ref.id);
    if (apiKey) {
      try {
        const fields = encodeURIComponent('id,name,mimeType,size,md5Checksum,modifiedTime');
        const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(ref.id)}?fields=${fields}&key=${encodeURIComponent(apiKey)}`;
        const meta = await httpGetJson<RawDriveFile>(url);
        rawFiles.push(meta);
      } catch {
        warnings.push(`Não foi possível ler metadados do arquivo ${ref.id}`);
      }
    } else {
      rawFiles.push({
        id: ref.id,
        name: `media-${ref.id}.jpg`,
        mimeType: 'image/jpeg',
        size: '0',
      });
    }
  }

  const filtered = filterDriveFiles(rawFiles, apiKey, maxFileSizeMB);
  return {
    items: filtered.items,
    warnings: [...warnings, ...filtered.warnings],
  };
}
