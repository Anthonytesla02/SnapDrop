import type {
  ComplianceIssue,
  ComplianceReport,
  FitMode,
  StickerRecord,
} from '../types';

export const SNAP_RECOMMENDED_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const SNAP_HARD_WARNING_BYTES = 25 * 1024 * 1024; // 25 MB
export const SNAP_RECOMMENDED_MAX_DIM = 512;
export const SNAP_RECOMMENDED_MAX_DURATION_MS = 8000;

export function formatBytes(bytes: number): string {
  if (bytes <= 0 || !Number.isFinite(bytes)) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return 'Still';
  const sec = ms / 1000;
  if (sec < 1) return `${Math.round(ms)} ms`;
  return `${sec.toFixed(sec >= 10 ? 0 : 1)}s`;
}

export function sanitizeStickerFilename(name: string, ext = 'gif'): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/\.(gif|webp|png|jpe?g)$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const safeBase = cleaned || 'snap-sticker';
  const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'gif';
  return `${safeBase}.${safeExt}`;
}

export function isSupportedStickerMime(mimeType: string, fileName: string): boolean {
  const lowerMime = mimeType.toLowerCase();
  const lowerName = fileName.toLowerCase();
  if (lowerMime === 'image/gif' || lowerName.endsWith('.gif')) return true;
  if (lowerMime === 'image/webp' || lowerName.endsWith('.webp')) return true;
  if (lowerMime === 'image/png' || lowerName.endsWith('.png')) return true;
  return false;
}

export function evaluateStickerCompliance(sticker: {
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  width: number;
  height: number;
  frameCount: number;
  durationMs: number;
}): ComplianceReport {
  const issues: ComplianceIssue[] = [];

  if (!isSupportedStickerMime(sticker.mimeType, sticker.fileName)) {
    issues.push({
      code: 'format',
      severity: 'error',
      message: 'Unsupported file format',
      recommendation: 'Use animated .gif, .webp, or transparent .png files.',
    });
  }

  if (sticker.sizeBytes > SNAP_HARD_WARNING_BYTES) {
    issues.push({
      code: 'file-size',
      severity: 'error',
      message: `File is ${formatBytes(sticker.sizeBytes)} (over 25 MB)`,
      recommendation: 'Trim or compress this GIF so Snapchat uploads stay fast and reliable.',
    });
  } else if (sticker.sizeBytes > SNAP_RECOMMENDED_MAX_BYTES) {
    issues.push({
      code: 'file-size',
      severity: 'warning',
      message: `File is ${formatBytes(sticker.sizeBytes)} (above 5 MB target)`,
      recommendation: 'Lower target canvas size or reduce FPS for snappier sticker loading.',
    });
  }

  if (sticker.width > SNAP_RECOMMENDED_MAX_DIM || sticker.height > SNAP_RECOMMENDED_MAX_DIM) {
    issues.push({
      code: 'dimensions',
      severity: 'warning',
      message: `Canvas is ${sticker.width}x${sticker.height}px`,
      recommendation: 'Resize to 512px square or smaller for crisp Snapchat stickers.',
    });
  }

  if (sticker.frameCount > 80) {
    issues.push({
      code: 'frames',
      severity: 'warning',
      message: `${sticker.frameCount} animation frames`,
      recommendation: 'Trim or lower frame rate so the sticker loops cleanly under 1 MB.',
    });
  }

  if (sticker.durationMs > SNAP_RECOMMENDED_MAX_DURATION_MS) {
    issues.push({
      code: 'duration',
      severity: 'warning',
      message: `Loop lasts ${formatDuration(sticker.durationMs)}`,
      recommendation: 'Keep sticker loops around 1-4 seconds for best reaction timing.',
    });
  }

  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarning = issues.some((i) => i.severity === 'warning');

  if (hasError) {
    return { status: 'error', label: 'Needs Fix', issues };
  }
  if (hasWarning) {
    return { status: 'warning', label: 'Optimize', issues };
  }
  return { status: 'ready', label: 'Ready', issues };
}

export interface DrawRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function computeStickerFitRect(
  sourceWidth: number,
  sourceHeight: number,
  targetSize: number,
  fitMode: FitMode,
  paddingPercent: number
): DrawRect {
  const safeW = Math.max(1, sourceWidth);
  const safeH = Math.max(1, sourceHeight);
  const safeTarget = Math.max(16, targetSize);
  const padPx = Math.round((safeTarget * Math.max(0, Math.min(35, paddingPercent))) / 100);
  const innerSize = Math.max(16, safeTarget - padPx * 2);

  if (fitMode === 'original') {
    const scale = Math.min(1, innerSize / Math.max(safeW, safeH));
    const width = Math.round(safeW * scale);
    const height = Math.round(safeH * scale);
    return {
      x: Math.round((safeTarget - width) / 2),
      y: Math.round((safeTarget - height) / 2),
      width,
      height,
    };
  }

  const scale =
    fitMode === 'cover'
      ? Math.max(innerSize / safeW, innerSize / safeH)
      : Math.min(innerSize / safeW, innerSize / safeH);

  const width = Math.round(safeW * scale);
  const height = Math.round(safeH * scale);
  return {
    x: Math.round((safeTarget - width) / 2),
    y: Math.round((safeTarget - height) / 2),
    width,
    height,
  };
}

export type LibraryFilter = 'all' | 'animated' | 'optimize' | 'exported';
export type LibrarySort = 'newest' | 'name' | 'size';

export function filterAndSortStickers(
  stickers: StickerRecord[],
  query: string,
  filter: LibraryFilter,
  sort: LibrarySort,
  packFilter: string
): StickerRecord[] {
  const trimmed = query.trim().toLowerCase();

  const filtered = stickers.filter((s) => {
    if (packFilter !== 'all' && s.settings.packName !== packFilter) return false;
    if (filter === 'animated' && !s.isAnimated) return false;
    if (filter === 'optimize') {
      const report = evaluateStickerCompliance(s);
      if (report.status === 'ready') return false;
    }
    if (filter === 'exported' && s.exportedCount === 0) return false;

    if (trimmed) {
      const hay = `${s.settings.displayName} ${s.fileName} ${s.settings.packName}`.toLowerCase();
      if (!hay.includes(trimmed)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  if (sort === 'name') {
    sorted.sort((a, b) => a.settings.displayName.localeCompare(b.settings.displayName));
  } else if (sort === 'size') {
    sorted.sort((a, b) => b.sizeBytes - a.sizeBytes);
  } else {
    sorted.sort((a, b) => b.createdAt - a.createdAt);
  }
  return sorted;
}

export function validatePackageName(pkg: string): string | null {
  const trimmed = pkg.trim();
  if (!trimmed) return 'Package name is required.';
  if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(trimmed)) {
    return 'Use lowercase dot notation like com.yourname.snapdrop';
  }
  return null;
}

export function bytesToDataUrl(bytes: Uint8Array, mimeType: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const chunks: string[] = [];
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const a = bytes[i];
    const b = i + 1 < len ? bytes[i + 1] : 0;
    const c = i + 2 < len ? bytes[i + 2] : 0;
    const triple = (a << 16) | (b << 8) | c;
    chunks.push(
      chars[(triple >> 18) & 0x3f] +
        chars[(triple >> 12) & 0x3f] +
        (i + 1 < len ? chars[(triple >> 6) & 0x3f] : '=') +
        (i + 2 < len ? chars[triple & 0x3f] : '=')
    );
  }
  return `data:${mimeType};base64,${chunks.join('')}`;
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
