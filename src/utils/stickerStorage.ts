import { DEFAULT_APK_CONFIG, type ApkConfig, type StickerRecord } from '../types';
import { createSampleStickers } from './sampleStickers';

const STICKERS_KEY = 'snapdrop.stickers.v1';
const APK_CONFIG_KEY = 'snapdrop.apkConfig.v1';
const INITIALIZED_KEY = 'snapdrop.initialized.v1';

export function loadStickers(): StickerRecord[] {
  try {
    const raw = localStorage.getItem(STICKERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as StickerRecord[];
      }
    }
    const alreadyInit = localStorage.getItem(INITIALIZED_KEY);
    if (!alreadyInit) {
      const samples = createSampleStickers();
      saveStickers(samples);
      localStorage.setItem(INITIALIZED_KEY, '1');
      return samples;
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
