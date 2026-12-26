import { DEFAULT_APK_CONFIG, type ApkConfig, type StickerRecord } from '../types';
import { idbLoadStickers, idbSaveStickers } from './indexedDbStorage';
import { createSampleStickers } from './sampleStickers';

const STICKERS_KEY = 'snapdrop.stickers.v1';
const APK_CONFIG_KEY = 'snapdrop.apkConfig.v1';
const INITIALIZED_KEY = 'snapdrop.initialized.v1';

export async function loadStickersAsync(): Promise<StickerRecord[]> {
  const fromIdb = await idbLoadStickers();
  if (fromIdb && fromIdb.length > 0) {
    return fromIdb;
  }

  const alreadyInit = (() => {
    try {
      return localStorage.getItem(INITIALIZED_KEY) === '1';
    } catch {
      return false;
    }
  })();

  if (!alreadyInit) {
    const samples = createSampleStickers();
    await idbSaveStickers(samples);
    try {
      localStorage.setItem(INITIALIZED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    return samples;
  }

  if (fromIdb !== null) {
    return fromIdb;
  }

  return loadStickers();
}

export async function saveStickersAsync(stickers: StickerRecord[]): Promise<boolean> {
  const savedToIdb = await idbSaveStickers(stickers);
  if (savedToIdb) return true;
  return saveStickers(stickers);
}

export function loadStickers(): StickerRecord[] {
  try {
    const raw = localStorage.getItem(STICKERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as StickerRecord[];
      }
    }
  } catch {
    // Fallback safely if storage is unavailable or corrupted
  }
  return [];
}

export function saveStickers(stickers: StickerRecord[]): boolean {
  try {
    localStorage.setItem(STICKERS_KEY, JSON.stringify(stickers));
    return true;
  } catch {
    return false;
  }
}

export function loadApkConfig(): ApkConfig {
  try {
    const raw = localStorage.getItem(APK_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_APK_CONFIG };
    const parsed = JSON.parse(raw) as Partial<ApkConfig>;
    return {
      ...DEFAULT_APK_CONFIG,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_APK_CONFIG };
  }
}

export function saveApkConfig(config: ApkConfig): void {
  try {
    localStorage.setItem(APK_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors
  }
}
