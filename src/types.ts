export type AppTab = 'import' | 'library' | 'apk';

export type FitMode = 'contain' | 'cover' | 'original';

export type BorderStyle = 'none' | 'white' | 'dark' | 'snap';

export type PreviewBackdrop = 'checker' | 'snap' | 'dark' | 'light';

export type ComplianceStatus = 'ready' | 'warning' | 'error';

export type StickerSource = 'upload' | 'sample';

export interface GifMetadata {
  isValidGif: boolean;
  version: 'GIF87a' | 'GIF89a' | 'unknown';
  width: number;
  height: number;
  frameCount: number;
  durationMs: number;
  isAnimated: boolean;
  hasTransparency: boolean;
  loopCount: number | null; // 0 = infinite
}

export interface StickerSettings {
  displayName: string;
  packName: string;
  targetSize: 256 | 384 | 512;
  fitMode: FitMode;
  paddingPercent: number; // 0..24
  borderStyle: BorderStyle;
  borderWidth: number; // 0..16
  maxFps: 12 | 15 | 20 | 30;
  playbackSpeed: 0.75 | 1 | 1.25 | 1.5;
  bgColor: 'transparent' | '#FFFFFF' | '#111110' | '#FFE800';
}

export interface ComplianceIssue {
  code: 'format' | 'file-size' | 'dimensions' | 'frames' | 'duration';
  severity: 'warning' | 'error';
  message: string;
  recommendation: string;
}

export interface ComplianceReport {
  status: ComplianceStatus;
  label: string;
  issues: ComplianceIssue[];
}

export interface StickerRecord {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  frameCount: number;
  durationMs: number;
  isAnimated: boolean;
  hasTransparency: boolean;
  source: StickerSource;
  createdAt: number;
  exportedCount: number;
  lastExportedAt: number | null;
  settings: StickerSettings;
  dataUrl: string;
  inQueue: boolean;
}

export type CodemagicWorkflowMode = 'debug' | 'release' | 'both';
export type CodemagicInstanceType = 'linux_x2' | 'linux_x4' | 'mac_mini_m2';

export interface ApkConfig {
  appName: string;
  packageName: string;
  versionName: string;
  minSdk: 24 | 26 | 28;
  maxStickerSizeKb: 500 | 1000 | 2000 | 5000 | 10000;
  targetFolderName: string;
  autoOpenSnapchat: boolean;
  includeShareReceiver: boolean;
  convertStaticToPng: boolean;
  codemagicMode: CodemagicWorkflowMode;
  codemagicInstance: CodemagicInstanceType;
  codemagicNotifyEmail: string;
  includeReleaseSigning: boolean;
}

export const DEFAULT_STICKER_SETTINGS: Omit<StickerSettings, 'displayName'> = {
  packName: 'My Stickers',
  targetSize: 512,
  fitMode: 'contain',
  paddingPercent: 6,
  borderStyle: 'none',
  borderWidth: 6,
  maxFps: 15,
  playbackSpeed: 1,
  bgColor: 'transparent',
};

export const DEFAULT_APK_CONFIG: ApkConfig = {
  appName: 'SnapDrop',
  packageName: 'com.snapdrop.stickerimporter',
  versionName: '1.0.0',
  minSdk: 26,
  maxStickerSizeKb: 5000,
  targetFolderName: 'SnapDrop Stickers',
  autoOpenSnapchat: true,
  includeShareReceiver: true,
  convertStaticToPng: false,
  codemagicMode: 'debug',
  codemagicInstance: 'mac_mini_m2',
  codemagicNotifyEmail: '',
  includeReleaseSigning: false,
};
