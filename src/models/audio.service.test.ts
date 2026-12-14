import assert from 'node:assert/strict';
import test from 'node:test';
import { audioToVoiceNote, videoToMp3 } from './audio.service.js';
import { IMAGE_AUDIO_MAX_BYTES, VIDEO_GIF_MAX_BYTES } from '../utils/media-limits.js';

test('audio conversion rejects buffers above the audio and video size limits', async () => {
  await assert.rejects(
    () => audioToVoiceNote(Buffer.alloc(IMAGE_AUDIO_MAX_BYTES + 1)),
    /maksimal 10 MB/
  );
  await assert.rejects(
    () => videoToMp3(Buffer.alloc(VIDEO_GIF_MAX_BYTES + 1)),
    /maksimal 15 MB/
  );
});

test('audio conversion applies the video limit to GIF inputs', async () => {
  const gif = Buffer.alloc(VIDEO_GIF_MAX_BYTES + 1);
  gif.write('GIF89a', 0, 'ascii');

  await assert.rejects(() => audioToVoiceNote(gif), /maksimal 15 MB/);
});
