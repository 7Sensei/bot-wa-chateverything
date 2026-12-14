import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createStickerExif,
  parseStickerExifMetadata,
  sanitizeStickerMetadata,
} from './sticker.service.js';
import { imageToSticker, videoToSticker } from './sticker.service.js';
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
