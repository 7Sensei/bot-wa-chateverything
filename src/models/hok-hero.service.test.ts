import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HokHeroService,
  type HokHeroServiceConfig,
} from './hok-hero.service.js';
import type { HokHeroMetadataProvider } from './hok-hero-metadata.js';

const config: HokHeroServiceConfig = {
  supabaseUrl: 'https://project.supabase.co/',
  supabaseAnonKey: 'sb_publishable_test',
  supabaseHokBucket: 'assets-hok-female',
  supabaseHokPrefix: '/heroes/',
};

function response(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function requestBody(init: RequestInit | undefined): Record<string, unknown> {
  return JSON.parse(String(init?.body)) as Record<string, unknown>;
}

function metadataService(
  folder: string,
  metadata?: HokHeroMetadataProvider
): HokHeroService {
  return new HokHeroService({
    config,
    metadata,
    random: () => 0,
    fetchImpl: async (_input, init) => {
      return requestBody(init).prefix === 'heroes'
        ? response([{ id: null, name: folder }])
        : response([{ id: 'skin', name: '1.jpg' }]);
    },
  });
}

test('paginates folder listing, filters placeholders, and encodes public image paths', async () => {
  const offsets: number[] = [];
  const service = new HokHeroService({
    config,
    random: () => 0,
    fetchImpl: async (input, init) => {
      const body = requestBody(init);
      if (body.prefix === 'heroes') {
        offsets.push(Number(body.offset));
        if (body.offset === 0) {
          return response([
            { id: null, name: 'Cai Yan' },
            { id: null, name: '.emptyFolderPlaceholder' },
            ...Array.from({ length: 198 }, (_, index) => ({
              id: null,
              name: `Hero ${index}`,
            })),
          ]);
        }
        return response([]);
      }
      assert.equal(body.prefix, 'heroes/Cai Yan');
      return response([
        { id: null, name: '.emptyFolderPlaceholder' },
        { id: 'zero', name: '0.jpg' },
        { id: 'one', name: '1.jpg' },
        { id: 'ignored', name: 'readme.txt' },
      ]);
    },
  });

  const hero = await service.getRandomHero();
  assert.deepEqual(offsets, [0, 200]);
  assert.equal(hero.heroName, 'Cai Yan');
  assert.equal(hero.skinLabel, 'Skin Default');
  assert.equal(hero.totalSkins, 2);
  assert.equal(
    hero.imageUrl,
    'https://project.supabase.co/storage/v1/object/public/assets-hok-female/heroes/Cai%20Yan/0.jpg'
  );
});

test('keeps Chang’ge folder capitalization and encodes special path characters', async () => {
  const service = new HokHeroService({
    config,
    random: () => 0,
    fetchImpl: async (_input, init) => {
      const body = requestBody(init);
      return body.prefix === 'heroes'
        ? response([{ id: null, name: "Chang'e" }])
        : response([{ id: 'skin', name: 'default.webp' }]);
    },
  });
  const hero = await service.getRandomHero();
  assert.equal(hero.heroName, "Chang'e");
  assert.match(hero.imageUrl, /heroes\/Chang%27e\/default\.webp$/);
});

test('encodes all configured space-containing hero folder names', async () => {
  for (const folder of ['Cai Yan', 'Consort Yu', 'Da Qiao']) {
    const service = new HokHeroService({
      config,
      random: () => 0,
      fetchImpl: async (_input, init) => {
        const body = requestBody(init);
        return body.prefix === 'heroes'
          ? response([{ id: null, name: folder }])
          : response([{ id: 'skin', name: '1.jpg' }]);
      },
    });
    const hero = await service.getRandomHero();
    assert.match(hero.imageUrl, new RegExp(`heroes/${folder.replace(' ', '%20')}/1\\.jpg$`));
  }
});

test('maps zero, default, and numbered skin names', async () => {
  const skins = ['default.JPG', '0.jpg', ...Array.from({ length: 9 }, (_, i) => `${i + 1}.jpg`)];
  for (const [index, filename] of skins.entries()) {
    let randomCall = 0;
    const service = new HokHeroService({
      config,
      random: () => {
        randomCall += 1;
        return randomCall === 1 ? 0 : (index + 0.01) / skins.length;
      },
      fetchImpl: async (_input, init) => {
        const body = requestBody(init);
        return body.prefix === 'heroes'
          ? response([{ id: null, name: 'Angela' }])
          : response(skins.map((name) => ({ id: name, name })));
      },
    });
    const hero = await service.getRandomHero();
    assert.equal(hero.skinLabel, index < 2 ? 'Skin Default' : `Skin ${index - 1}`);
    assert.equal(hero.totalSkins, skins.length);
  }
});

test('uses the six-hour cache for both hero folders and skin files', async () => {
  let requests = 0;
  const service = new HokHeroService({
    config,
    random: () => 0,
    fetchImpl: async (_input, init) => {
      requests += 1;
      return requestBody(init).prefix === 'heroes'
        ? response([{ id: null, name: 'Angela' }])
        : response([{ id: 'skin', name: '1.jpg' }]);
    },
  });
  await service.getRandomHero();
  await service.getRandomHero();
  assert.equal(requests, 2);
});

test('loads bundled metadata and supports exact and case-insensitive injected lookups', async () => {
  const bundled = await metadataService('Angela').pickRandomHero();
  assert.equal(bundled.metadata?.heroId, 142);
  assert.equal(bundled.metadata?.identity, 'Enigmatic Mage');

  const exact = await metadataService('Angela', {
    Angela: { role: 'Mage', cnName: '安琪拉' },
  }).pickRandomHero();
  assert.deepEqual(exact.metadata, { role: 'Mage', cnName: '安琪拉' });

  const caseInsensitive = await metadataService('angela', {
    Angela: { role: 'Mage' },
  }).pickRandomHero();
  assert.deepEqual(caseInsensitive.metadata, { role: 'Mage' });
});

test('returns no metadata for unlisted heroes without adding empty fields', async () => {
  const hero = await metadataService('Unknown Hero', {
    Angela: { role: 'Mage' },
  }).pickRandomHero();
  assert.equal(hero.metadata, undefined);
  assert.equal(Object.hasOwn(hero, 'metadata'), false);
});

test('retries at most three different hero folders when they contain no valid images', async () => {
  const attempted: string[] = [];
  const service = new HokHeroService({
    config,
    random: () => 0,
    fetchImpl: async (_input, init) => {
      const prefix = requestBody(init).prefix as string;
      if (prefix === 'heroes') {
        return response(['A', 'B', 'C', 'D'].map((name) => ({ id: null, name })));
      }
      attempted.push(prefix);
      return response([{ id: null, name: '.emptyFolderPlaceholder' }]);
    },
  });
  await assert.rejects(service.getRandomHero(), /Belum ada skin gambar/);
  await assert.rejects(service.getRandomHero(), /Belum ada skin gambar/);
  assert.deepEqual(attempted, [
    'heroes/A', 'heroes/B', 'heroes/C',
    'heroes/A', 'heroes/B', 'heroes/C',
  ]);
});

test('does not cache an empty folder listing and includes the RLS SELECT hint', async () => {
  let requests = 0;
  const service = new HokHeroService({
    config,
    fetchImpl: async () => {
      requests += 1;
      return response([]);
    },
  });
  await assert.rejects(service.getRandomHero(), /policy RLS SELECT pada storage\.objects/);
  await assert.rejects(service.getRandomHero(), /policy RLS SELECT pada storage\.objects/);
  assert.equal(requests, 2);
});

test('reports incomplete Supabase environment without making a request', async () => {
  let requests = 0;
  const service = new HokHeroService({
    config: { ...config, supabaseAnonKey: '' },
    fetchImpl: async () => {
      requests += 1;
      return response([]);
    },
  });
  await assert.rejects(service.getRandomHero(), /SUPABASE_URL.*SUPABASE_ANON_KEY.*SUPABASE_HOK_BUCKET/);
  assert.equal(requests, 0);
});

test('sends apikey only for publishable keys and bearer auth for JWT keys', async () => {
  const seenHeaders: Headers[] = [];
  const service = new HokHeroService({
    config,
    fetchImpl: async (_input, init) => {
      seenHeaders.push(new Headers(init?.headers));
      return requestBody(init).prefix === 'heroes'
        ? response([{ id: null, name: 'Angela' }])
        : response([{ id: 'skin', name: '1.jpg' }]);
    },
  });
  await service.getRandomHero();
  assert.equal(seenHeaders[0]?.get('apikey'), 'sb_publishable_test');
  assert.equal(seenHeaders[0]?.has('authorization'), false);

  const jwtService = new HokHeroService({
    config: { ...config, supabaseAnonKey: 'eyJhbGci.eyJzdWI.signature' },
    fetchImpl: async (_input, init) => {
      seenHeaders.push(new Headers(init?.headers));
      return requestBody(init).prefix === 'heroes'
        ? response([{ id: null, name: 'Angela' }])
        : response([{ id: 'skin', name: '1.jpg' }]);
    },
  });
  await jwtService.getRandomHero();
  assert.equal(
    seenHeaders[2]?.get('authorization'),
    'Bearer eyJhbGci.eyJzdWI.signature'
  );
});

test('converts HTTP and timeout failures into friendly errors', async () => {
  const rejected = new HokHeroService({
    config,
    fetchImpl: async () => response({}, 403),
  });
  await assert.rejects(rejected.getRandomHero(), /policy RLS SELECT/);

  const timedOut = new HokHeroService({
    config,
    timeoutMs: 1,
    fetchImpl: async (_input, init) => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      if (init?.signal?.aborted) throw new Error('aborted');
      return response([]);
    },
  });
  await assert.rejects(timedOut.getRandomHero(), /timeout/);
});
