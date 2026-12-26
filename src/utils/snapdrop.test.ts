import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_APK_CONFIG } from '../types';
import { buildAndroidApkProject } from './apkProjectBuilder';
import { encodeGif89a, quantizeRgbaFrame } from './gifEncoder';
import { isGifSignature, parseGifBytes } from './gifParser';
import { createSampleStickers } from './sampleStickers';
import {
  bytesToDataUrl,
  computeStickerFitRect,
  dataUrlToBytes,
  evaluateStickerCompliance,
  filterAndSortStickers,
  formatBytes,
  formatDuration,
  sanitizeStickerFilename,
  validatePackageName,
} from './stickerRules';

test('GIF89a encoder and parser round-trip animated multi-frame GIF', () => {
  const width = 16;
  const height = 16;
  const palette = new Uint8Array([
    0, 0, 0, // transparent
    255, 232, 0, // snap yellow
    17, 17, 16, // graphite ink
  ]);
  const frameA = new Uint8Array(width * height).fill(1);
  const frameB = new Uint8Array(width * height).fill(2);

  const bytes = encodeGif89a({
    width,
    height,
    palette,
    transparentIndex: 0,
    loopCount: 0,
    frames: [
      { indices: frameA, delayCs: 10, disposal: 2 },
      { indices: frameB, delayCs: 15, disposal: 2 },
    ],
  });

  assert.equal(isGifSignature(bytes), true);
  const parsed = parseGifBytes(bytes);
  assert.equal(parsed.isValidGif, true);
  assert.equal(parsed.version, 'GIF89a');
  assert.equal(parsed.width, width);
  assert.equal(parsed.height, height);
  assert.equal(parsed.frameCount, 2);
  assert.equal(parsed.isAnimated, true);
  assert.equal(parsed.hasTransparency, true);
  assert.equal(parsed.durationMs, 250);
  assert.equal(parsed.loopCount, 0);
});

test('parseGifBytes rejects non-GIF buffers safely', () => {
  const fake = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const parsed = parseGifBytes(fake);
  assert.equal(parsed.isValidGif, false);
  assert.equal(parsed.frameCount, 0);
});

test('quantizeRgbaFrame preserves transparency and produces valid palette', () => {
  const rgba = new Uint8ClampedArray([
    0, 0, 0, 0, // transparent
    255, 232, 0, 255, // yellow
    17, 17, 16, 255, // dark
    255, 232, 0, 255, // yellow
  ]);
  const res = quantizeRgbaFrame(rgba, true, 16);
  assert.equal(res.transparentIndex, 0);
  assert.equal(res.indices[0], 0);
  assert.ok(res.indices[1] > 0);
  assert.equal(res.indices[1], res.indices[3]);
  assert.ok(res.palette.length >= 9);
});

test('sample animated stickers are valid multi-frame transparent GIFs', () => {
  const samples = createSampleStickers();
  assert.equal(samples.length, 4);
  for (const s of samples) {
    assert.equal(s.isAnimated, true);
    assert.ok(s.frameCount >= 8);
    assert.equal(s.hasTransparency, true);
    assert.equal(s.width, 96);
    assert.equal(s.height, 96);
    const bytes = dataUrlToBytes(s.dataUrl);
    assert.equal(isGifSignature(bytes), true);
    const encoded = bytesToDataUrl(bytes, 'image/gif');
    assert.equal(encoded, s.dataUrl);
  }
});

test('evaluateStickerCompliance distinguishes ready, warning, and error states', () => {
  const ready = evaluateStickerCompliance({
    mimeType: 'image/gif',
    fileName: 'good-large.gif',
    sizeBytes: 2.4 * 1024 * 1024,
    width: 384,
    height: 384,
    frameCount: 18,
    durationMs: 1800,
  });
  assert.equal(ready.status, 'ready');
  assert.equal(ready.issues.length, 0);

  const warning = evaluateStickerCompliance({
    mimeType: 'image/gif',
    fileName: 'big.gif',
    sizeBytes: 6.5 * 1024 * 1024,
    width: 800,
    height: 800,
    frameCount: 95,
    durationMs: 9000,
  });
  assert.equal(warning.status, 'warning');
  assert.equal(warning.issues.length, 4);

  const error = evaluateStickerCompliance({
    mimeType: 'application/pdf',
    fileName: 'bad.pdf',
    sizeBytes: 26 * 1024 * 1024,
    width: 512,
    height: 512,
    frameCount: 1,
    durationMs: 0,
  });
  assert.equal(error.status, 'error');
  assert.equal(error.label, 'Needs Fix');
});

test('computeStickerFitRect computes centered contain, cover, and original bounds', () => {
  const contain = computeStickerFitRect(400, 200, 500, 'contain', 10);
  assert.equal(contain.width, 400);
  assert.equal(contain.height, 200);
  assert.equal(contain.x, 50);
  assert.equal(contain.y, 150);

  const cover = computeStickerFitRect(400, 200, 500, 'cover', 0);
  assert.equal(cover.height, 500);
  assert.equal(cover.width, 1000);
  assert.equal(cover.x, -250);
  assert.equal(cover.y, 0);
});

test('formatters and filename sanitizer behave cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(1024 * 1024 * 2.5), '2.50 MB');
  assert.equal(formatDuration(0), 'Still');
  assert.equal(formatDuration(650), '650 ms');
  assert.equal(formatDuration(2400), '2.4s');
  assert.equal(sanitizeStickerFilename('My Hype!! Sticker.gif'), 'my-hype-sticker.gif');
});

test('filterAndSortStickers supports search, filter, pack, and sorting', () => {
  const samples = createSampleStickers();
  const bySearch = filterAndSortStickers(samples, 'flame', 'all', 'newest', 'all');
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].fileName, 'hype-flame.gif');

  const exportedOnly = filterAndSortStickers(samples, '', 'exported', 'newest', 'all');
  assert.equal(exportedOnly.length, 2);

  const byPack = filterAndSortStickers(samples, '', 'all', 'name', 'Reactions');
  assert.equal(byPack.length, 2);
  assert.equal(byPack[0].settings.displayName, 'Burst Pop');
});

test('validatePackageName and buildAndroidApkProject produce Codemagic-ready Android files', () => {
  assert.equal(validatePackageName('com.snapdrop.importer'), null);
  assert.ok(validatePackageName('INVALID'));
  assert.ok(validatePackageName('singleword'));

  const files = buildAndroidApkProject({
    ...DEFAULT_APK_CONFIG,
    appName: 'MySnap',
    packageName: 'com.acme.mysnap',
    targetFolderName: 'Custom Snaps',
    includeShareReceiver: true,
    autoOpenSnapchat: true,
    codemagicMode: 'both',
    codemagicInstance: 'mac_mini_m2',
    codemagicNotifyEmail: 'builds@example.com',
    includeReleaseSigning: true,
  });

  const yaml = files.find((f) => f.label === 'codemagic.yaml');
  const manifest = files.find((f) => f.label === 'AndroidManifest.xml');
  const mainKt = files.find((f) => f.label === 'MainActivity.kt');
  const exporter = files.find((f) => f.label === 'StickerExporter.kt');
  const appGradle = files.find((f) => f.label === 'app/build.gradle.kts');
  const gradleProps = files.find((f) => f.label === 'gradle.properties');
  const wrapperProps = files.find((f) => f.label === 'gradle-wrapper.properties');
  const iconXml = files.find((f) => f.label === 'ic_launcher.xml');
  const themesXml = files.find((f) => f.label === 'themes.xml');

  assert.ok(yaml?.content.includes('android-debug-apk:'));
  assert.ok(yaml?.content.includes('android-release-apk:'));
  assert.ok(yaml?.content.includes('instance_type: mac_mini_m2'));
  assert.ok(yaml?.content.includes('builds@example.com'));
  assert.ok(yaml?.content.includes('app/build/outputs/apk/debug/*.apk'));
  assert.ok(yaml?.content.includes('app/build/outputs/apk/release/*.apk'));
  assert.ok(yaml?.content.includes('snapdrop_keystore'));
  assert.ok(manifest?.content.includes('com.snapchat.android'));
  assert.ok(manifest?.content.includes('android.intent.action.SEND_MULTIPLE'));
  assert.ok(manifest?.content.includes('@style/Theme.SnapDrop'));
  assert.ok(mainKt?.content.includes('package com.acme.mysnap'));
  assert.ok(mainKt?.content.includes('Custom Snaps'));
  assert.ok(exporter?.content.includes('FileProvider'));
  assert.ok(appGradle?.content.includes('CM_KEYSTORE_PATH'));
  assert.ok(gradleProps?.content.includes('android.useAndroidX=true'));
  assert.ok(wrapperProps?.content.includes('gradle-8.7-bin.zip'));
  assert.ok(iconXml?.content.includes('ic_launcher_foreground'));
  assert.ok(themesXml?.content.includes('Theme.SnapDrop'));
});
