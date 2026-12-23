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

test('remote pack folder listing uses the service role and ignores files', async () => {
  let requestBody: unknown;
  const service = new StickerPackService({
    supabaseUrl: 'https://supabase.example',
    serviceRoleKey: 'service-role-secret',
    fetchImpl: async (input, init = {}) => {
      assert.equal(String(input), 'https://supabase.example/storage/v1/object/list/assets-stickers');
      assert.equal(init.method, 'POST');
      const headers = new Headers(init.headers);
      assert.equal(headers.get('Authorization'), 'Bearer service-role-secret');
      assert.equal(headers.get('apikey'), 'service-role-secret');
      requestBody = JSON.parse(String(init.body));
      return Response.json([
        { id: null, name: 'lofi' },
        { id: 'file-id', name: '01.webp' },
        { id: null, name: '.emptyFolderPlaceholder' },
      ]);
    },
  });

  assert.deepEqual(await service.listRemotePackFolders(), ['lofi']);
  assert.deepEqual(requestBody, {
    prefix: 'pack',
    limit: 100,
    offset: 0,
    sortBy: { column: 'name', order: 'asc' },
  });
});

test('remote refresh reads manifests and updates the six-hour cache', async () => {
  let requests = 0;
  const service = new StickerPackService({
    supabaseUrl: 'https://supabase.example',
    serviceRoleKey: 'service-role-secret',
    fetchImpl: async (input, init = {}) => {
      requests += 1;
      if (init.method === 'POST') {
        return Response.json([{ id: null, name: 'lofi' }]);
      }
      assert.equal(
        String(input),
        'https://supabase.example/storage/v1/object/public/assets-stickers/pack/lofi/manifest.json'
      );
      return Response.json({
        slug: 'lofi',
        count: 1,
        hasAudio: true,
        items: [{
          id: '01',
          src: 'https://assets.example/01.webp',
          audio: 'https://assets.example/01.ogg',
          durationMs: 9250,
        }],
      });
    },
  });

  const refreshed = await service.refreshStickerPacksFromSupabase();
  assert.equal(refreshed.length, 1);
  assert.equal(refreshed[0]?.slug, 'lofi');
  assert.equal(refreshed[0]?.stickers[0]?.durationMs, 9250);
  assert.deepEqual(await service.getStickerPacks(), refreshed);
  assert.equal(requests, 2);
});

test('asset upload uses the storage endpoint, service role, and upsert header', async () => {
  const asset = Buffer.from([1, 2, 3]);
  const service = new StickerPackService({
    supabaseUrl: 'https://supabase.example',
    serviceRoleKey: 'service-role-secret',
    fetchImpl: async (input, init = {}) => {
      assert.equal(
        String(input),
        'https://supabase.example/storage/v1/object/assets-stickers/pack/lofi/01.webp'
      );
      assert.equal(init.method, 'POST');
      const headers = new Headers(init.headers);
      assert.equal(headers.get('Authorization'), 'Bearer service-role-secret');
      assert.equal(headers.get('Content-Type'), 'image/webp');
      assert.equal(headers.get('x-upsert'), 'true');
      assert.deepEqual(Buffer.from(await new Response(init.body).arrayBuffer()), asset);
      return new Response('uploaded', { status: 200 });
    },
  });

  assert.equal(
    await service.uploadPackAsset('lofi', '01.webp', asset, 'image/webp'),
    'https://supabase.example/storage/v1/object/public/assets-stickers/pack/lofi/01.webp'
  );
});

test('remote folder listing reports HTTP failures explicitly', async () => {
  const service = new StickerPackService({
    serviceRoleKey: 'service-role-secret',
    fetchImpl: async () => new Response(null, { status: 403 }),
  });

  await assert.rejects(service.listRemotePackFolders(), /HTTP 403/);
});

test('remote refresh reports folders without manifests instead of silently omitting them', async () => {
  const service = new StickerPackService({
    serviceRoleKey: 'service-role-secret',
    fetchImpl: async (input, init = {}) => {
      if (init.method === 'POST') return Response.json([{ id: null, name: 'broken-pack' }]);
      return new Response(null, { status: 404 });
    },
  });

  await assert.rejects(
    service.refreshStickerPacksFromSupabase(),
    /Folder pack "broken-pack" tidak memiliki manifest\.json/
  );
});

test('empty remote refresh also replaces the cached public pack list', async () => {
  let requests = 0;
  const service = new StickerPackService({
    serviceRoleKey: 'service-role-secret',
    fetchImpl: async (_input, init = {}) => {
      requests += 1;
      assert.equal(init.method, 'POST');
      return Response.json([]);
    },
  });

  assert.deepEqual(await service.refreshStickerPacksFromSupabase(), []);
  assert.deepEqual(await service.getStickerPacks(), []);
  assert.equal(requests, 1);
});
