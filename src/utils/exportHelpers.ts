import JSZip from 'jszip';
import type { ApkConfig, StickerRecord } from '../types';
import { buildAndroidApkProject } from './apkProjectBuilder';
import { encodeGif89a, quantizeRgbaFrame } from './gifEncoder';
import {
  computeStickerFitRect,
  dataUrlToBytes,
  sanitizeStickerFilename,
} from './stickerRules';

export interface ExportResult {
  method: 'share' | 'download' | 'zip';
  count: number;
  message: string;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Converts a sticker's edited canvas into a single-frame GIF89a Blob when exporting
 * still PNG/WebP images or applying custom borders/backgrounds on non-animated files.
 */
async function renderStaticStickerAsGif(sticker: StickerRecord): Promise<Blob> {
  const size = sticker.settings.targetSize;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas renderer.');
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode sticker image.'));
    el.src = sticker.dataUrl;
  });

  if (sticker.settings.bgColor !== 'transparent') {
    ctx.fillStyle = sticker.settings.bgColor;
    ctx.fillRect(0, 0, size, size);
  } else {
    ctx.clearRect(0, 0, size, size);
  }

  const rect = computeStickerFitRect(
    img.naturalWidth || sticker.width,
    img.naturalHeight || sticker.height,
    size,
    sticker.settings.fitMode,
    sticker.settings.paddingPercent
  );

  if (sticker.settings.borderStyle !== 'none' && sticker.settings.borderWidth > 0) {
    const bw = sticker.settings.borderWidth;
    ctx.fillStyle =
      sticker.settings.borderStyle === 'white'
        ? '#FFFFFF'
        : sticker.settings.borderStyle === 'snap'
          ? '#FFE800'
          : '#111110';
    const r = Math.min(24, Math.round(size * 0.08));
    ctx.beginPath();
    ctx.roundRect(rect.x - bw, rect.y - bw, rect.width + bw * 2, rect.height + bw * 2, r);
    ctx.fill();
  }

  ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height);
  const imageData = ctx.getImageData(0, 0, size, size);
  const preserveTransparency = sticker.settings.bgColor === 'transparent';
  const { palette, indices, transparentIndex } = quantizeRgbaFrame(
    imageData.data,
    preserveTransparency,
    255
  );
  const gifBytes = encodeGif89a({
    width: size,
    height: size,
    palette,
    frames: [{ indices, delayCs: 10, disposal: preserveTransparency ? 2 : 1 }],
    transparentIndex,
  });

  return new Blob([gifBytes.slice()], { type: 'image/gif' });
}

export async function stickerToFile(sticker: StickerRecord): Promise<File> {
  const filename = sanitizeStickerFilename(sticker.settings.displayName || sticker.fileName, 'gif');

  // Preserve original multi-frame animated GIF bytes so animation is never flattened
  if (sticker.isAnimated && sticker.mimeType === 'image/gif') {
    const bytes = dataUrlToBytes(sticker.dataUrl);
    return new File([bytes.slice()], filename, { type: 'image/gif' });
  }

  // Convert static PNG/WebP or single-frame GIFs through the canvas + GIF89a encoder
  try {
    const gifBlob = await renderStaticStickerAsGif(sticker);
    return new File([gifBlob], filename, { type: 'image/gif' });
  } catch {
    const bytes = dataUrlToBytes(sticker.dataUrl);
    return new File([bytes.slice()], sanitizeStickerFilename(sticker.fileName, 'gif'), {
      type: sticker.mimeType || 'image/gif',
    });
  }
}

export function canShareFiles(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  );
}

/**
 * Shares one or multiple stickers via the Android native Share Sheet (to Snapchat),
 * falling back cleanly to a GIF download or ZIP pack on desktop browsers.
 */
export async function exportStickersToSnapchat(
  stickers: StickerRecord[],
  preferZipOnDesktop = true
): Promise<ExportResult> {
  if (stickers.length === 0) {
    throw new Error('Select at least one sticker to export.');
  }

  const files = await Promise.all(stickers.map((s) => stickerToFile(s)));

  if (canShareFiles() && navigator.canShare({ files })) {
    try {
      await navigator.share({
        title: files.length === 1 ? files[0].name : `${files.length} Snapchat GIF Stickers`,
        text: 'Import custom GIF stickers into Snapchat',
        files,
      });
      return {
        method: 'share',
        count: files.length,
        message:
          files.length === 1
            ? `Shared ${files[0].name} to your Android share sheet.`
            : `Shared ${files.length} stickers to your Android share sheet.`,
      };
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') {
        return {
          method: 'share',
          count: 0,
          message: 'Share canceled.',
        };
      }
      // Fall through to file download / ZIP
    }
  }

  if (files.length === 1 || !preferZipOnDesktop) {
    for (const file of files) {
      triggerDownload(file, file.name);
    }
    return {
      method: 'download',
      count: files.length,
      message:
        files.length === 1
          ? `Downloaded ${files[0].name}. Open Snapchat's sticker picker to use it.`
          : `Downloaded ${files.length} GIF sticker files.`,
    };
  }

  return downloadStickerPackZip(stickers, 'snapdrop-sticker-pack');
}

export async function downloadStickerPackZip(
  stickers: StickerRecord[],
  packLabel: string
): Promise<ExportResult> {
  if (stickers.length === 0) {
    throw new Error('No stickers selected for ZIP export.');
  }

  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const sticker of stickers) {
    const file = await stickerToFile(sticker);
    let name = file.name;
    let counter = 2;
    while (usedNames.has(name)) {
      name = file.name.replace(/\.gif$/i, `-${counter}.gif`);
      counter += 1;
    }
    usedNames.add(name);
    zip.file(name, file);
  }

  zip.file(
    'HOW-TO-IMPORT-INTO-SNAPCHAT.txt',
    [
      'SnapDrop — Snapchat GIF Sticker Pack',
      '======================================',
      '',
      '1. Extract these .gif files into Pictures/SnapDrop Stickers on your Android phone.',
      '2. Open Snapchat, create or open a Snap/Chat, and open your Sticker / Gallery picker.',
      '3. Select any saved GIF sticker (or pick them from Gboard GIF keyboard inside Chat).',
      '4. For one-tap sharing directly from your gallery, open SnapDrop on Android or build the APK project.',
      '',
    ].join('\n')
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  const zipName = `${sanitizeStickerFilename(packLabel, 'zip').replace(/\.zip$/, '')}.zip`;
  triggerDownload(blob, zipName);

  return {
    method: 'zip',
    count: stickers.length,
    message: `Downloaded ${zipName} with ${stickers.length} sticker${stickers.length === 1 ? '' : 's'}.`,
  };
}

export async function downloadAndroidApkSourceZip(config: ApkConfig): Promise<string> {
  const files = buildAndroidApkProject(config);
  const zip = new JSZip();
  for (const entry of files) {
    zip.file(entry.path, entry.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const baseName = sanitizeStickerFilename(config.appName || 'snapdrop', 'zip').replace(
    /\.zip$/,
    ''
  );
  const fileName = `${baseName}-codemagic-apk.zip`;
  triggerDownload(blob, fileName);
  return fileName;
}

export function downloadCodemagicYamlFile(config: ApkConfig): string {
  const files = buildAndroidApkProject(config);
  const yaml = files.find((f) => f.path === 'codemagic.yaml')?.content ?? '';
  const blob = new Blob([yaml], { type: 'text/yaml;charset=utf-8' });
  triggerDownload(blob, 'codemagic.yaml');
  return 'codemagic.yaml';
}
