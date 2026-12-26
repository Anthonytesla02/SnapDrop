import { DEFAULT_STICKER_SETTINGS, type StickerRecord } from '../types';
import { encodeGif89a } from './gifEncoder';
import { parseGifBytes } from './gifParser';
import { bytesToDataUrl } from './stickerRules';

const SIZE = 96;

function setPixel(buf: Uint8Array, x: number, y: number, colorIdx: number) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= SIZE || iy < 0 || iy >= SIZE) return;
  buf[iy * SIZE + ix] = colorIdx;
}

function fillCircle(buf: Uint8Array, cx: number, cy: number, r: number, colorIdx: number) {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) {
        setPixel(buf, x, y, colorIdx);
      }
    }
  }
}

function fillRoundedRect(
  buf: Uint8Array,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r: number,
  colorIdx: number
) {
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
      const cx = Math.max(x0 + r, Math.min(x, x1 - r));
      const cy = Math.max(y0 + r, Math.min(y, y1 - r));
      if (Math.hypot(x - cx, y - cy) <= r) {
        setPixel(buf, x, y, colorIdx);
      }
    }
  }
}

function buildFlameGif(): Uint8Array {
  // 0: transparent, 1: dark outline, 2: orange, 3: gold, 4: white sparkle, 5: deep red
  const palette = new Uint8Array([
    0, 0, 0,
    17, 17, 16,
    255, 107, 26,
    255, 224, 27,
    255, 255, 255,
    225, 45, 57,
  ]);
  const frames = [];
  for (let f = 0; f < 10; f++) {
    const t = (f / 10) * Math.PI * 2;
    const bounce = Math.sin(t) * 4;
    const sway = Math.cos(t) * 3;
    const buf = new Uint8Array(SIZE * SIZE);

    // Outer white sticker outline + dark inner stroke
    fillCircle(buf, 48, 57 + bounce * 0.5, 28, 4);
    fillCircle(buf, 48 + sway, 37 + bounce, 18, 4);
    fillCircle(buf, 48, 57 + bounce * 0.5, 24, 1);
    fillCircle(buf, 48 + sway, 38 + bounce, 14, 1);

    // Outer flame fill
    fillCircle(buf, 48, 58 + bounce * 0.5, 21, 5);
    fillCircle(buf, 48 + sway, 40 + bounce, 12, 2);
    fillCircle(buf, 48, 56 + bounce * 0.5, 18, 2);
    fillCircle(buf, 48 + sway * 0.6, 44 + bounce, 9, 2);

    // Warm golden core
    fillCircle(buf, 48, 62 + bounce * 0.4, 12, 3);
    fillCircle(buf, 48 - sway * 0.4, 52 + bounce * 0.8, 7, 3);
    fillCircle(buf, 48, 65 + bounce * 0.3, 6, 4);

    // Eyes for playful sticker feel
    fillCircle(buf, 42, 57 + bounce * 0.5, 2.4, 1);
    fillCircle(buf, 54, 57 + bounce * 0.5, 2.4, 1);

    // Orbiting spark
    const sx = 48 + Math.cos(t) * 33;
    const sy = 44 + Math.sin(t * 2) * 14;
    fillCircle(buf, sx, sy, 3.2, 3);

    frames.push({ indices: buf, delayCs: 8, disposal: 2 as const });
  }
  return encodeGif89a({ width: SIZE, height: SIZE, palette, frames, transparentIndex: 0 });
}

function buildSmileyGif(): Uint8Array {
  // 0: transparent, 1: ink, 2: snap yellow, 3: coral blush, 4: white border, 5: deep amber
  const palette = new Uint8Array([
    0, 0, 0,
    17, 17, 16,
    255, 232, 0,
    255, 112, 96,
    255, 255, 255,
    235, 188, 0,
  ]);
  const frames = [];
  for (let f = 0; f < 10; f++) {
    const t = (f / 10) * Math.PI * 2;
    const bob = Math.sin(t) * 3;
    const wink = f === 4 || f === 5;
    const buf = new Uint8Array(SIZE * SIZE);

    // Rotating rays
    for (let r = 0; r < 8; r++) {
      const ang = (r / 8) * Math.PI * 2 + t * 0.25;
      const rx = 48 + Math.cos(ang) * 36;
      const ry = 48 + bob + Math.sin(ang) * 36;
      fillCircle(buf, rx, ry, 5.5, 4);
      fillCircle(buf, rx, ry, 3.2, 5);
    }

    // White sticker backing
    fillCircle(buf, 48, 48 + bob, 32, 4);
    fillCircle(buf, 48, 48 + bob, 28, 1);
    fillCircle(buf, 48, 48 + bob, 24.5, 2);

    // Cheek blush
    fillCircle(buf, 34, 52 + bob, 4, 3);
    fillCircle(buf, 62, 52 + bob, 4, 3);

    // Eyes
    fillCircle(buf, 38, 43 + bob, 3.5, 1);
    if (wink) {
      fillRoundedRect(buf, 54, 42 + bob, 63, 45 + bob, 1.5, 1);
    } else {
      fillCircle(buf, 58, 43 + bob, 3.5, 1);
    }

    // Smile arc
    for (let a = 0.25; a <= Math.PI - 0.25; a += 0.08) {
      const sx = 48 + Math.cos(a) * 12;
      const sy = 50 + bob + Math.sin(a) * 10;
      fillCircle(buf, sx, sy, 2.2, 1);
    }

    frames.push({ indices: buf, delayCs: 10, disposal: 2 as const });
  }
  return encodeGif89a({ width: SIZE, height: SIZE, palette, frames, transparentIndex: 0 });
}

function buildHeartGif(): Uint8Array {
  // 0: transparent, 1: ink, 2: rose, 3: soft pink, 4: white border
  const palette = new Uint8Array([
    0, 0, 0,
    17, 17, 16,
    244, 63, 94,
    255, 164, 182,
    255, 255, 255,
  ]);
  const frames = [];
  for (let f = 0; f < 8; f++) {
    const t = (f / 8) * Math.PI * 2;
    const scale = 1 + Math.sin(t) * 0.12;
    const buf = new Uint8Array(SIZE * SIZE);

    const drawHeart = (s: number, cIdx: number) => {
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const nx = (x - 48) / (24 * s);
          const ny = -(y - 46) / (24 * s) + 0.18;
          const eq = Math.pow(nx * nx + ny * ny - 1, 3) - nx * nx * ny * ny * ny;
          if (eq <= 0) setPixel(buf, x, y, cIdx);
        }
      }
    };

    drawHeart(scale * 1.24, 4);
    drawHeart(scale * 1.1, 1);
    drawHeart(scale, 2);

    // Highlight pill inside heart
    fillCircle(buf, 36, 37, 4.5 * scale, 3);
    fillCircle(buf, 33, 41, 2.5 * scale, 3);

    // Floating side hearts
    const pulse = Math.sin(t * 2) * 3;
    fillCircle(buf, 75, 24 + pulse, 4, 2);
    fillCircle(buf, 22, 68 - pulse, 3.5, 3);

    frames.push({ indices: buf, delayCs: 9, disposal: 2 as const });
  }
  return encodeGif89a({ width: SIZE, height: SIZE, palette, frames, transparentIndex: 0 });
}

function buildStarBurstGif(): Uint8Array {
  // 0: transparent, 1: ink, 2: cobalt, 3: cyan, 4: white, 5: snap yellow
  const palette = new Uint8Array([
    0, 0, 0,
    17, 17, 16,
    29, 78, 216,
    56, 189, 248,
    255, 255, 255,
    255, 232, 0,
  ]);
  const frames = [];
  for (let f = 0; f < 10; f++) {
    const t = (f / 10) * Math.PI * 2;
    const rot = t * 0.5;
    const pulse = 1 + Math.sin(t) * 0.08;
    const buf = new Uint8Array(SIZE * SIZE);

    const drawStar = (outerR: number, innerR: number, colorIdx: number) => {
      const spikes = 10;
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const dx = x - 48;
          const dy = y - 48;
          const dist = Math.hypot(dx, dy);
          if (dist > outerR) continue;
          const ang = Math.atan2(dy, dx) + rot;
          const wave = Math.cos(ang * spikes) * 0.5 + 0.5;
          const limit = innerR + (outerR - innerR) * wave;
          if (dist <= limit) setPixel(buf, x, y, colorIdx);
        }
      }
    };

    drawStar(40 * pulse, 28 * pulse, 4);
    drawStar(36 * pulse, 24 * pulse, 1);
    drawStar(32 * pulse, 21 * pulse, 2);
    fillCircle(buf, 48, 48, 17 * pulse, 5);
    fillCircle(buf, 48, 48, 10 * pulse, 4);
    fillCircle(buf, 48, 48, 6 * pulse, 3);

    frames.push({ indices: buf, delayCs: 8, disposal: 2 as const });
  }
  return encodeGif89a({ width: SIZE, height: SIZE, palette, frames, transparentIndex: 0 });
}

export function createSampleStickers(): StickerRecord[] {
  const specs: Array<{
    id: string;
    fileName: string;
    displayName: string;
    packName: string;
    build: () => Uint8Array;
    exportedCount: number;
  }> = [
    {
      id: 'sample-hype-flame',
      fileName: 'hype-flame.gif',
      displayName: 'Hype Flame',
      packName: 'Starter Pack',
      build: buildFlameGif,
      exportedCount: 2,
    },
    {
      id: 'sample-good-vibes',
      fileName: 'good-vibes.gif',
      displayName: 'Sunny Wink',
      packName: 'Starter Pack',
      build: buildSmileyGif,
      exportedCount: 1,
    },
    {
      id: 'sample-pulse-heart',
      fileName: 'pulse-heart.gif',
      displayName: 'Pulse Heart',
      packName: 'Reactions',
      build: buildHeartGif,
      exportedCount: 0,
    },
    {
      id: 'sample-burst-pop',
      fileName: 'burst-pop.gif',
      displayName: 'Burst Pop',
      packName: 'Reactions',
      build: buildStarBurstGif,
      exportedCount: 0,
    },
  ];

  const now = Date.now();
  return specs.map((spec, idx) => {
    const bytes = spec.build();
    const meta = parseGifBytes(bytes);
    return {
      id: spec.id,
      fileName: spec.fileName,
      mimeType: 'image/gif',
      sizeBytes: bytes.length,
      width: meta.width,
      height: meta.height,
      frameCount: meta.frameCount,
      durationMs: meta.durationMs,
      isAnimated: meta.isAnimated,
      hasTransparency: meta.hasTransparency,
      source: 'sample',
      createdAt: now - (specs.length - idx) * 60_000,
      exportedCount: spec.exportedCount,
      lastExportedAt: spec.exportedCount > 0 ? now - idx * 3_600_000 : null,
      settings: {
        ...DEFAULT_STICKER_SETTINGS,
        displayName: spec.displayName,
        packName: spec.packName,
      },
      dataUrl: bytesToDataUrl(bytes, 'image/gif'),
      inQueue: true,
    };
  });
}
