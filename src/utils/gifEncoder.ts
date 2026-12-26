export interface GifEncodeFrame {
  /** Palette index for every pixel (length === width * height). */
  indices: Uint8Array;
  /** Frame delay in centiseconds (1/100th sec). Minimum 2 recommended. */
  delayCs: number;
  /** Disposal method: 2 = restore to background (best for transparent animated stickers). */
  disposal?: 0 | 1 | 2;
}

export interface GifEncodeOptions {
  width: number;
  height: number;
  /** RGB palette triples: length must be 3 * 2^N (up to 256 colors). */
  palette: Uint8Array;
  frames: GifEncodeFrame[];
  /** Index in palette to mark transparent, or null if opaque. */
  transparentIndex?: number | null;
  /** 0 = loop forever. */
  loopCount?: number;
}

function writeUint16LE(out: number[], value: number) {
  out.push(value & 0xff, (value >> 8) & 0xff);
}

/**
 * Pure LZW encoder for GIF89a image data.
 * Emits length-prefixed sub-blocks terminated by a 0x00 byte.
 */
function lzwEncode(indices: Uint8Array, minCodeSize: number): number[] {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;

  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;
  const maxTableSize = 4096;

  // Compact dictionary using Map<number, number> where key = (prefix << 8) | suffix
  let dict = new Map<number, number>();
  const subBlocks: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;
  let currentBlock: number[] = [];

  const flushSubBlock = () => {
    if (currentBlock.length > 0) {
      subBlocks.push(currentBlock.length, ...currentBlock);
      currentBlock = [];
    }
  };

  const emitCode = (code: number) => {
    bitBuffer |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      currentBlock.push(bitBuffer & 0xff);
      bitBuffer >>= 8;
      bitCount -= 8;
      if (currentBlock.length === 255) {
        flushSubBlock();
      }
    }
  };

  const resetTable = () => {
    dict = new Map<number, number>();
    codeSize = minCodeSize + 1;
    nextCode = endCode + 1;
  };

  emitCode(clearCode);

  if (indices.length > 0) {
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const suffix = indices[i];
      const key = (prefix << 8) | suffix;
      const existing = dict.get(key);
      if (existing !== undefined) {
        prefix = existing;
      } else {
        emitCode(prefix);
        if (nextCode < maxTableSize) {
          dict.set(key, nextCode);
          if (nextCode === 1 << codeSize && codeSize < 12) {
            codeSize += 1;
          }
          nextCode += 1;
        } else {
          emitCode(clearCode);
          resetTable();
        }
        prefix = suffix;
      }
    }
    emitCode(prefix);
  }

  emitCode(endCode);

  if (bitCount > 0) {
    currentBlock.push(bitBuffer & 0xff);
  }
  flushSubBlock();
  subBlocks.push(0); // block terminator

  return subBlocks;
}

/**
 * Encodes an indexed-color palette + frame list into a valid binary GIF89a Uint8Array.
 */
export function encodeGif89a(options: GifEncodeOptions): Uint8Array {
  const { width, height, palette, frames, transparentIndex = null, loopCount = 0 } = options;

  const colorCount = Math.max(2, Math.floor(palette.length / 3));
  let colorBits = 1;
  while (1 << colorBits < colorCount && colorBits < 8) {
    colorBits += 1;
  }
  const paddedTableEntries = 1 << colorBits;
  const minCodeSize = Math.max(2, colorBits);

  const out: number[] = [];

  // Header: GIF89a
  out.push(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);

  // Logical Screen Descriptor
  writeUint16LE(out, width);
  writeUint16LE(out, height);
  const packed = 0x80 | ((colorBits - 1) << 4) | (colorBits - 1);
  out.push(packed);
  out.push(transparentIndex !== null ? transparentIndex & 0xff : 0); // bg color index
  out.push(0); // pixel aspect ratio

  // Global Color Table (padded to 3 * 2^colorBits)
  for (let i = 0; i < paddedTableEntries * 3; i++) {
    out.push(i < palette.length ? palette[i] : 0);
  }

  // NETSCAPE2.0 Application Extension for looping animations
  if (frames.length > 1) {
    out.push(0x21, 0xff, 0x0b);
    const appId = 'NETSCAPE2.0';
    for (let i = 0; i < appId.length; i++) {
      out.push(appId.charCodeAt(i));
    }
    out.push(0x03, 0x01);
    writeUint16LE(out, loopCount);
    out.push(0x00);
  }

  // Encode frames
  for (const frame of frames) {
    const disposal = frame.disposal ?? (transparentIndex !== null ? 2 : 1);
    const delayCs = Math.max(2, Math.round(frame.delayCs));

    // Graphic Control Extension
    out.push(0x21, 0xf9, 0x04);
    const gcePacked = (disposal << 2) | (transparentIndex !== null ? 0x01 : 0x00);
    out.push(gcePacked);
    writeUint16LE(out, delayCs);
    out.push(transparentIndex !== null ? transparentIndex & 0xff : 0);
    out.push(0x00);

    // Image Descriptor
    out.push(0x2c);
    writeUint16LE(out, 0);
    writeUint16LE(out, 0);
    writeUint16LE(out, width);
    writeUint16LE(out, height);
    out.push(0x00); // no local color table

    // LZW Image Data
    out.push(minCodeSize);
    const encoded = lzwEncode(frame.indices, minCodeSize);
    for (let i = 0; i < encoded.length; i++) {
      out.push(encoded[i]);
    }
  }

  // Trailer
  out.push(0x3b);

  return new Uint8Array(out);
}

/**
 * Quantizes an RGBA pixel buffer into a compact 255-color + optional transparent palette
 * using 5-bit color bucketing with priority for frequent colors.
 */
export function quantizeRgbaFrame(
  rgba: Uint8ClampedArray,
  preserveTransparency: boolean,
  maxColors = 255
): { palette: Uint8Array; indices: Uint8Array; transparentIndex: number | null } {
  const pixelCount = Math.floor(rgba.length / 4);
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();

  for (let i = 0; i < pixelCount; i++) {
    const a = rgba[i * 4 + 3];
    if (preserveTransparency && a < 110) continue;
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    // 5-bit-per-channel bucket key
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.count += 1;
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }

  const limit = preserveTransparency ? Math.min(maxColors, 255) : Math.min(maxColors, 256);
  const sorted = Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);

  const transparentIndex = preserveTransparency ? 0 : null;
  const startIdx = preserveTransparency ? 1 : 0;
  const totalEntries = Math.max(2, startIdx + sorted.length);
  const palette = new Uint8Array(totalEntries * 3);

  const paletteColors: Array<{ r: number; g: number; b: number }> = [];
  for (let i = 0; i < sorted.length; i++) {
    const entry = sorted[i];
    const r = Math.round(entry.r / entry.count);
    const g = Math.round(entry.g / entry.count);
    const b = Math.round(entry.b / entry.count);
    palette[(startIdx + i) * 3] = r;
    palette[(startIdx + i) * 3 + 1] = g;
    palette[(startIdx + i) * 3 + 2] = b;
    paletteColors.push({ r, g, b });
  }

  const indices = new Uint8Array(pixelCount);
  const cache = new Map<number, number>();

  for (let i = 0; i < pixelCount; i++) {
    const a = rgba[i * 4 + 3];
    if (preserveTransparency && a < 110) {
      indices[i] = 0;
      continue;
    }
    if (paletteColors.length === 0) {
      indices[i] = 0;
      continue;
    }
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const cached = cache.get(key);
    if (cached !== undefined) {
      indices[i] = cached;
      continue;
    }
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let p = 0; p < paletteColors.length; p++) {
      const c = paletteColors[p];
      const dr = r - c.r;
      const dg = g - c.g;
      const db = b - c.b;
      const d = dr * dr + dg * dg + db * db;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = p;
        if (d === 0) break;
      }
    }
    const mapped = startIdx + bestIdx;
    cache.set(key, mapped);
    indices[i] = mapped;
  }

  return { palette, indices, transparentIndex };
}
