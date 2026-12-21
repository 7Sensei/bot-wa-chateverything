import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createStickerExif,
  parseStickerExifMetadata,
  sanitizeStickerMetadata,
} from './sticker.service.js';
import {
  imageToSticker,
  runEncodingLadder,
  videoToSticker,
} from './sticker.service.js';
import { IMAGE_AUDIO_MAX_BYTES, VIDEO_GIF_MAX_BYTES } from '../utils/media-limits.js';

test('sticker EXIF parser reads generated pack metadata from the binary payload', () => {
  const exif = createStickerExif('Test pack', 'Test author', ['✨', '🔥']);

  assert.deepEqual(parseStickerExifMetadata(exif), {
    packName: 'Test pack',
    publisher: 'Test author',
    emojis: ['✨', '🔥'],
  });
});

test('sticker EXIF parser rejects malformed or unrelated payloads', () => {
  assert.equal(parseStickerExifMetadata(Buffer.from('not-json')), null);
  assert.equal(parseStickerExifMetadata(Buffer.from('{"other":"value"}')), null);
});

test('sticker metadata removes path and control characters and is length-limited', () => {
  const exif = createStickerExif('../pack\\name/\0\u001f', 'author'.repeat(20));
  const metadata = parseStickerExifMetadata(exif);

  assert.equal(metadata?.packName, 'packname');
  assert.equal(metadata?.publisher?.length, 64);
  assert.equal(sanitizeStickerMetadata('safe/../name\\'), 'safename');
});

test('sticker conversion rejects oversized image and video buffers before FFmpeg', async () => {
  await assert.rejects(
    () => imageToSticker(Buffer.alloc(IMAGE_AUDIO_MAX_BYTES + 1)),
    /maksimal 10 MB/
  );
  await assert.rejects(
    () => videoToSticker(Buffer.alloc(VIDEO_GIF_MAX_BYTES + 1)),
    /maksimal 15 MB/
  );
});

test('adaptive encoding ladder continues to the next quality after oversized output', async () => {
  const attempts: number[] = [];
  const result = await runEncodingLadder(
    [30, 25, 20],
    async (fps) => {
      attempts.push(fps);
      return fps === 20 ? Buffer.from('encoded') : null;
    }
  );

  assert.deepEqual(attempts, [30, 25, 20]);
  assert.equal(result?.toString(), 'encoded');
});

test('adaptive encoding ladder retries after an encoding error', async () => {
  const attempts: number[] = [];
  const stepErrors: number[] = [];
  const result = await runEncodingLadder(
    [30, 25, 20],
    async (fps) => {
      attempts.push(fps);
      if (fps === 30) throw new Error('encoder failed');
      return Buffer.from(`${fps}fps`);
    },
    (_error, fps) => stepErrors.push(fps)
  );

  assert.deepEqual(attempts, [30, 25]);
  assert.deepEqual(stepErrors, [30]);
  assert.equal(result?.toString(), '25fps');
});

test('adaptive encoding ladder surfaces an error when every encoding attempt fails', async () => {
  const attempts: number[] = [];
  await assert.rejects(
    runEncodingLadder([30, 25, 20], async (fps) => {
      attempts.push(fps);
      throw new Error(`failed at ${fps}`);
    }),
    /Semua tahap encoding stiker gagal/
  );
  assert.deepEqual(attempts, [30, 25, 20]);
});
