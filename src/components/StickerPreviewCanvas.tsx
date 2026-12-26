import { useState } from 'react';
import type { PreviewBackdrop, StickerRecord } from '../types';

interface StickerPreviewCanvasProps {
  sticker: StickerRecord;
  backdrop: PreviewBackdrop;
  sizeClass?: string;
}

const BACKDROP_CLASSES: Record<PreviewBackdrop, string> = {
  checker: 'checker-bg',
  snap: 'bg-[#FFE800]',
  dark: 'bg-[#111110]',
  light: 'bg-white',
};

export function StickerPreviewCanvas({
  sticker,
  backdrop,
  sizeClass = 'aspect-square w-full',
}: StickerPreviewCanvasProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const { fitMode, paddingPercent, borderStyle, borderWidth, bgColor } = sticker.settings;

  const objectFit =
    fitMode === 'cover' ? 'object-cover' : fitMode === 'original' ? 'object-none' : 'object-contain';

  const borderColor =
    borderStyle === 'white'
      ? '#FFFFFF'
      : borderStyle === 'snap'
        ? '#FFE800'
        : borderStyle === 'dark'
          ? '#111110'
          : 'transparent';

  const fillBg = bgColor === 'transparent' ? 'transparent' : bgColor;

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-line flex items-center justify-center ${BACKDROP_CLASSES[backdrop]} ${sizeClass}`}
      style={{
        padding: `${paddingPercent}%`,
      }}
    >
      <div
        className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl transition-all duration-150"
        style={{
          backgroundColor: fillBg,
          border:
            borderStyle !== 'none' && borderWidth > 0
              ? `${borderWidth}px solid ${borderColor}`
              : 'none',
          boxShadow:
            borderStyle !== 'none' && borderWidth > 0
              ? '0 6px 18px rgba(17, 17, 16, 0.14)'
              : 'none',
        }}
      >
        {!imgFailed ? (
          <img
            src={sticker.dataUrl}
            alt={sticker.settings.displayName || sticker.fileName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`max-h-full max-w-full ${
              fitMode === 'cover' ? 'h-full w-full' : 'h-full w-full'
            } ${objectFit}`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-canvas px-4 text-center">
            <span className="font-display text-sm font-bold text-ink">
              {sticker.settings.displayName}
            </span>
            <span className="mt-1 text-xs text-ink-muted">Preview unavailable</span>
          </div>
        )}
      </div>
    </div>
  );
}
