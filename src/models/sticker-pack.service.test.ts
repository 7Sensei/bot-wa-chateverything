import assert from 'node:assert/strict';
import test from 'node:test';
import {
  StickerPackNotFoundError,
  StickerPackService,
  StickerPackServiceError,
} from './sticker-pack.service.js';

const pack = {
  slug: 'lofi',
  title: 'Lo-fi Sounds',
  category: 'music',
  count: 1,
  hasAudio: true,
  manifestUrl: 'https://assets.example/pack/lofi/manifest.json',
  stickers: [{ id: 'one', src: 'https://assets.example/one.webp', audio: 'https://assets.example/one.ogg' }],
};

test('sticker pack list is cached for six hours and can be force-refreshed', async () => {
  let requests = 0;
  let now = 0;
  const service = new StickerPackService({
    supabaseUrl: 'https://supabase.example/',
    nowFn: () => now,
    fetchImpl: async (input) => {
      requests += 1;
      assert.equal(String(input), 'https://supabase.example/storage/v1/object/public/assets-stickers/packs.json');
      return Response.json([pack]);
    },
  });

  assert.deepEqual(await service.getStickerPacks(), [pack]);
  assert.deepEqual(await service.getStickerPacks(), [pack]);
  assert.equal(requests, 1);
  now += 6 * 60 * 60 * 1000 - 1;
  await service.getStickerPacks();
  assert.equal(requests, 1);
  now += 1;
  await service.getStickerPacks();
  assert.equal(requests, 2);
  await service.getStickerPacks(true);
  assert.equal(requests, 3);
});

test('manifest fetch parses media items from the encoded pack endpoint', async () => {
  const service = new StickerPackService({
    supabaseUrl: 'https://supabase.example',
    fetchImpl: async (input) => {
      assert.equal(String(input), 'https://supabase.example/storage/v1/object/public/assets-stickers/pack/lofi/manifest.json');
      return Response.json({
        slug: 'lofi',
        count: 2,
        hasAudio: true,
        items: [
          {
            id: 'sticker',
            src: 'https://assets.example/sticker.webp',
            audio: 'https://assets.example/sticker.ogg',
            durationMs: 9250,
          },
          { id: 'video', src: 'https://assets.example/video.webm', audio: 'https://assets.example/sound.ogg' },
        ],
      });
    },
  });

  const manifest = await service.getStickerPackManifest('lofi');
  assert.equal(manifest.items.length, 2);
  assert.equal(manifest.items[0]?.durationMs, 9250);
  assert.equal(manifest.items[1]?.durationMs, undefined);
  assert.equal(manifest.items[1]?.audio, 'https://assets.example/sound.ogg');
});

test('manifest 404 returns a specific pack-not-found error', async () => {
  const service = new StickerPackService({
    fetchImpl: async () => new Response(null, { status: 404 }),
  });
  await assert.rejects(service.getStickerPackManifest('missing'), StickerPackNotFoundError);
});

test('HTTP failures and malformed JSON are reported explicitly', async () => {
  const httpFailure = new StickerPackService({
    fetchImpl: async () => new Response(null, { status: 503 }),
  });
  await assert.rejects(httpFailure.getStickerPacks(), (error: unknown) =>
    error instanceof StickerPackServiceError && /HTTP 503/.test(error.message));

  const invalidJson = new StickerPackService({
    fetchImpl: async () => new Response('{not json', {
      headers: { 'Content-Type': 'application/json' },
    }),
  });
  await assert.rejects(invalidJson.getStickerPacks(), /bukan JSON yang valid/);
});
