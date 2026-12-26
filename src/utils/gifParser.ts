import type { GifMetadata } from '../types';

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function skipSubBlocks(bytes: Uint8Array, startOffset: number): number {
  let offset = startOffset;
  while (offset < bytes.length) {
    const blockSize = bytes[offset];
    offset += 1;
    if (blockSize === 0) break;
    offset += blockSize;
    if (offset > bytes.length) return bytes.length;
  }
  return offset;
}

/**
 * Pure binary parser for GIF87a and GIF89a streams.
 * Extracts dimensions, frame count, duration, transparency, and looping metadata.
 */
export function parseGifBytes(bytes: Uint8Array): GifMetadata {
  const empty: GifMetadata = {
    isValidGif: false,
    version: 'unknown',
    width: 0,
    height: 0,
    frameCount: 0,
    durationMs: 0,
    isAnimated: false,
    hasTransparency: false,
    loopCount: null,
  };

  if (bytes.length < 14) return empty;

  const sig = String.fromCharCode(
    bytes[0],
    bytes[1],
    bytes[2],
    bytes[3],
    bytes[4],
    bytes[5]
  );
  if (sig !== 'GIF87a' && sig !== 'GIF89a') {
    return empty;
  }

  const width = readUint16LE(bytes, 6);
  const height = readUint16LE(bytes, 8);
  const packed = bytes[10];
  const hasGlobalColorTable = (packed & 0x80) !== 0;
  const globalColorTableSize = hasGlobalColorTable ? 3 * (1 << ((packed & 0x07) + 1)) : 0;

  let offset = 13 + globalColorTableSize;
  let frameCount = 0;
  let durationCentiseconds = 0;
  let pendingDelayCs = 10;
  let hasTransparency = false;
  let loopCount: number | null = null;

  while (offset < bytes.length) {
    const introducer = bytes[offset];
    offset += 1;

    if (introducer === 0x3b) {
      // Trailer
      break;
    }

    if (introducer === 0x2c) {
      // Image Descriptor (9 bytes + optional local color table + LZW data)
      if (offset + 9 > bytes.length) break;
      const imgPacked = bytes[offset + 8];
      const hasLocalColorTable = (imgPacked & 0x80) !== 0;
      const localColorTableSize = hasLocalColorTable
        ? 3 * (1 << ((imgPacked & 0x07) + 1))
        : 0;
      offset += 9 + localColorTableSize;

      // Skip LZW minimum code size byte
      if (offset >= bytes.length) break;
      offset += 1;
      offset = skipSubBlocks(bytes, offset);

      frameCount += 1;
      durationCentiseconds += pendingDelayCs > 0 ? pendingDelayCs : 10;
      pendingDelayCs = 10;
      continue;
    }

    if (introducer === 0x21) {
      // Extension block
      if (offset >= bytes.length) break;
      const label = bytes[offset];
      offset += 1;

      if (label === 0xf9) {
        // Graphic Control Extension
        if (offset + 6 <= bytes.length && bytes[offset] === 4) {
          const gcePacked = bytes[offset + 1];
          if ((gcePacked & 0x01) !== 0) {
            hasTransparency = true;
          }
          const delay = readUint16LE(bytes, offset + 2);
          pendingDelayCs = delay === 0 ? 10 : delay;
          offset += 6; // blockSize(1) + payload(4) + terminator(1)
        } else {
          offset = skipSubBlocks(bytes, offset);
        }
      } else if (label === 0xff) {
        // Application Extension (check NETSCAPE2.0 loop count)
        if (offset < bytes.length) {
          const appBlockSize = bytes[offset];
          if (appBlockSize === 11 && offset + 12 <= bytes.length) {
            const appId = String.fromCharCode(
              ...Array.from(bytes.slice(offset + 1, offset + 12))
            );
            offset += 12;
            if (appId === 'NETSCAPE2.0' || appId === 'ANIMEXTS1.0') {
              if (offset + 4 <= bytes.length && bytes[offset] === 3 && bytes[offset + 1] === 1) {
                loopCount = readUint16LE(bytes, offset + 2);
                offset += 5;
                continue;
              }
            }
          }
          offset = skipSubBlocks(bytes, offset);
        }
      } else {
        offset = skipSubBlocks(bytes, offset);
      }
      continue;
    }

    // Unknown byte; stop parsing safely to avoid infinite loops
    break;
  }

  return {
    isValidGif: true,
    version: sig,
    width,
    height,
    frameCount: Math.max(frameCount, 0),
    durationMs: Math.round(durationCentiseconds * 10),
    isAnimated: frameCount > 1,
    hasTransparency,
    loopCount,
  };
}

export function isGifSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 6) return false;
  const sig = String.fromCharCode(
    bytes[0],
    bytes[1],
    bytes[2],
    bytes[3],
    bytes[4],
    bytes[5]
  );
  return sig === 'GIF87a' || sig === 'GIF89a';
}
