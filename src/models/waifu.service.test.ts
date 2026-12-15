import assert from 'node:assert/strict';
import test from 'node:test';
import { WaifuService } from './waifu.service.js';

function response(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function character(
  id: number,
  gender: string,
  image = `https://images.example/${id}.jpg`,
  overrides: Record<string, unknown> = {}
) {
  return {
    id,
    name: { full: `Character ${id}`, native: `Native ${id}` },
    gender,
    favourites: id * 10,
    siteUrl: `https://anilist.co/character/${id}`,
    image: { large: image, medium: `https://images.example/${id}-medium.jpg` },
    media: {
      nodes: [{ title: { romaji: `Anime ${id}`, english: `Anime English ${id}` } }],
    },
    ...overrides,
  };
}

function anilistPayload(characters: unknown[]) {
  return { data: { Page: { characters } } };
}

function nekosPayload(overrides: Record<string, unknown> = {}) {
  return {
    results: [{
      artist_name: 'Artist Waifu',
      url: 'https://nekos.best/image/waifu.jpg',
      source_url: 'https://example.com/source',
      ...overrides,
    }],
  };
}

test('posts the random AniList page, filters non-female and placeholder images, and parses anime data', async () => {
  let requestedUrl = '';
  let requestInit: RequestInit | undefined;
  const randomValues = [0.5, 0];
  const service = new WaifuService({
    fetchImpl: async (input, init) => {
      requestedUrl = String(input);
      requestInit = init;
      return response(anilistPayload([
        character(1, 'Male'),
        character(2, 'Female', 'https://images.example/default.jpg', {
          image: {
            large: 'https://images.example/default.jpg',
            medium: 'https://images.example/default.jpg',
          },
        }),
        character(3, 'Female', 'https://images.example/sakura.jpg'),
      ]));
    },
    randomFn: () => randomValues.shift() ?? 0,
  });

  const result = await service.getRandomWaifu();

  assert.equal(requestedUrl, 'https://graphql.anilist.co');
  assert.equal(requestInit?.method, 'POST');
  const body = JSON.parse(String(requestInit?.body)) as {
    query: string;
    variables: { page: number; perPage: number };
  };
  assert.deepEqual(body.variables, { page: 8, perPage: 25 });
  assert.match(body.query, /characters\(sort: FAVOURITES_DESC\)/);
  assert.match(body.query, /media\(sort: POPULARITY_DESC, perPage: 1\)/);
  assert.deepEqual(result, {
    name: 'Character 3',
    nativeName: 'Native 3',
    animeTitle: 'Anime English 3',
    imageUrl: 'https://images.example/sakura.jpg',
    sourceUrl: 'https://anilist.co/character/3',
    favorites: 30,
    isFallback: false,
  });
});

test('chooses a random page from 1 through 15', async () => {
  let body: Record<string, unknown> = {};
  const service = new WaifuService({
    fetchImpl: async (_input, init) => {
      body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return response(anilistPayload([character(5, 'Female')]));
    },
    randomFn: () => 0.999999,
  });

  await service.getRandomWaifu();
  assert.deepEqual(body.variables, { page: 15, perPage: 25 });
});

test('falls back to Nekos.best when AniList returns an HTTP error', async () => {
  const requests: string[] = [];
  const service = new WaifuService({
    fetchImpl: async (input, init) => {
      requests.push(`${init?.method ?? 'GET'} ${String(input)}`);
      if (init?.method === 'POST') return response({ message: 'unavailable' }, 503);
      return response(nekosPayload());
    },
  });

  assert.deepEqual(await service.getRandomWaifu(), {
    name: 'Artist Waifu',
    nativeName: null,
    animeTitle: null,
    imageUrl: 'https://nekos.best/image/waifu.jpg',
    sourceUrl: 'https://example.com/source',
    favorites: null,
    isFallback: true,
  });
  assert.deepEqual(requests, [
    'POST https://graphql.anilist.co',
    'GET https://nekos.best/api/v2/waifu',
  ]);
});

test('falls back to Nekos.best when AniList times out', async () => {
  const service = new WaifuService({
    fetchImpl: async (_input, init) => {
      if (init?.method === 'POST') {
        throw Object.assign(new Error('request aborted'), { name: 'AbortError' });
      }
      return response(nekosPayload({ artist_name: '', source_url: '' }));
    },
  });

  const result = await service.getRandomWaifu();
  assert.equal(result.name, 'Waifu Misterius');
  assert.equal(result.sourceUrl, result.imageUrl);
  assert.equal(result.isFallback, true);
});

test('falls back when AniList has no valid female characters', async () => {
  const service = new WaifuService({
    fetchImpl: async (_input, init) => init?.method === 'POST'
      ? response(anilistPayload([
        character(1, 'Male'),
        character(2, 'Female', 'https://images.example/default.jpg', {
          image: {
            large: 'https://images.example/default.jpg',
            medium: 'https://images.example/default.jpg',
          },
        }),
      ]))
      : response(nekosPayload()),
  });

  assert.equal((await service.getRandomWaifu()).isFallback, true);
});

test('rejects if both AniList and Nekos.best fail', async () => {
  let requests = 0;
  const service = new WaifuService({
    fetchImpl: async () => {
      requests++;
      return response({ message: 'unavailable' }, 503);
    },
  });

  await assert.rejects(service.getRandomWaifu(), /HTTP 503/);
  assert.equal(requests, 2);
});
