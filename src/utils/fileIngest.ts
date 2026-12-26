import { DEFAULT_STICKER_SETTINGS, type StickerRecord } from '../types';
import { parseGifBytes } from './gifParser';
import { isSupportedStickerMime } from './stickerRules';

export interface IngestResult {
  added: StickerRecord[];
  errors: string[];
}

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB per file

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not convert file to data URL.'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('File read failed.'));
    reader.readAsDataURL(file);
  });
}

function readImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 0, height: img.naturalHeight || 0 });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = dataUrl;
  });
}

function titleFromFilename(fileName: string): string {
  const base = fileName.replace(/\.(gif|webp|png|jpe?g)$/i, '');
  const spaced = base.replace(/[_-]+/g, ' ').trim();
  if (!spaced) return 'Custom Sticker';
  return spaced
    .split(/\s+/)
    .slice(0, 4)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export async function ingestStickerFiles(
  fileList: FileList | File[],
  defaultPackName = 'My Stickers'
): Promise<IngestResult> {
  const files = Array.from(fileList);
  const added: StickerRecord[] = [];
  const errors: string[] = [];

  for (const file of files) {
    if (!isSupportedStickerMime(file.type, file.name)) {
      errors.push(`${file.name}: unsupported format (use .gif, .webp, or .png).`);
      continue;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      errors.push(`${file.name}: exceeds 50 MB per-file limit.`);
      continue;
    }

    try {
      const [buffer, dataUrl] = await Promise.all([
        file.arrayBuffer(),
        fileToDataUrl(file),
      ]);
      const bytes = new Uint8Array(buffer);
      const mimeType =
        file.type ||
        (file.name.toLowerCase().endsWith('.webp')
          ? 'image/webp'
          : file.name.toLowerCase().endsWith('.png')
            ? 'image/png'
            : 'image/gif');

      const gifMeta = parseGifBytes(bytes);

      let width = gifMeta.width;
      let height = gifMeta.height;
      if (width === 0 || height === 0) {
        const dims = await readImageDimensions(dataUrl);
        width = dims.width || 512;
        height = dims.height || 512;
      }

      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `stk-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

      added.push({
        id,
        fileName: file.name,
        mimeType,
        sizeBytes: file.size,
        width,
        height,
        frameCount: gifMeta.isValidGif ? Math.max(1, gifMeta.frameCount) : 1,
        durationMs: gifMeta.isValidGif ? gifMeta.durationMs : 0,
        isAnimated: gifMeta.isValidGif ? gifMeta.isAnimated : false,
        hasTransparency: gifMeta.isValidGif ? gifMeta.hasTransparency : mimeType !== 'image/jpeg',
        source: 'upload',
        createdAt: Date.now() + added.length,
        exportedCount: 0,
        lastExportedAt: null,
        settings: {
          ...DEFAULT_STICKER_SETTINGS,
          displayName: titleFromFilename(file.name),
          packName: defaultPackName,
        },
        dataUrl,
        inQueue: true,
      });
    } catch {
      errors.push(`${file.name}: could not read file.`);
    }
  }

  return { added, errors };
}
