import type { UploadedMediaItem } from '../types/models';

export async function uploadToCloudinary(
  file: File,
  cloudName: string,
  uploadPreset: string,
  maxFileSizeMB: number
): Promise<UploadedMediaItem> {
  if (!cloudName.trim() || !uploadPreset.trim()) {
    throw new Error('Configure o Cloud Name e Upload Preset do Cloudinary nas Configurações (engrenagem).');
  }
  const isImage = file.type.startsWith('image/');
  const isVideo = file.type.startsWith('video/');
  if (!isImage && !isVideo) {
    throw new Error('Selecione uma imagem (JPG/PNG/WebP) ou vídeo (MP4/WebM).');
  }
  if (file.size > maxFileSizeMB * 1024 * 1024) {
    throw new Error(`Arquivo acima do limite de ${maxFileSizeMB} MB.`);
  }

  const form = new FormData();
  form.append('file', file);
  form.append('upload_preset', uploadPreset.trim());

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName.trim())}/auto/upload`,
    { method: 'POST', body: form }
  );
  if (!res.ok) {
    throw new Error('Falha no upload para o Cloudinary. Verifique Cloud Name e Upload Preset (Unsigned).');
  }
  const data = (await res.json()) as {
    public_id: string;
    secure_url: string;
    bytes?: number;
    resource_type?: string;
  };

  return {
    id: `cloud-${data.public_id.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
    name: file.name,
    url: data.secure_url,
    kind: data.resource_type === 'video' || isVideo ? 'video' : 'image',
    size: data.bytes || file.size,
    uploadedAt: Date.now(),
  };
}
