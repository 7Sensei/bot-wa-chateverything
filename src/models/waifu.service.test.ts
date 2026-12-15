import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpJsonCache } from '../utils/http-cache.js';
import { WaifuService } from './waifu.service.js';

function response(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function character(
  malId: number,
  about: string,
  imageUrl = `https://images.example/${malId}.jpg`,
  largeImageUrl = `https://images.example/large-${malId}.jpg`
) {
  return {
    mal_id: malId,
    name: `Character ${malId}`,
    name_kanji: `漢字${malId}`,
    url: `https://myanimelist.net/character/${malId}`,
    images: {
      jpg: {
        image_url: imageUrl,
        large_image_url: largeImageUrl,
      },
    },
    about,
    favorites: malId * 10,
  };
}

test('parses top characters, skips placeholders and male-dominated bios', async () => {
  const service = new WaifuService({
    fetchImpl: async () => response({
      data: [
        character(
          1,
          'She is a princess.',
          'https://images.example/questionmark.jpg',
          'https://images.example/questionmark.jpg'
        ),
        character(2, 'He is a prince and brother.'),
        character(3, 'She is a girl and a talented idol.'),
      ],
    }),
    randomFn: () => 0,
  });

  assert.deepEqual(await service.getRandomWaifu(), {
    malId: 3,
    name: 'Character 3',
    nameKanji: '漢字3',
    imageUrl: 'https://images.example/large-3.jpg',
    malUrl: 'https://myanimelist.net/character/3',
    favorites: 30,
    aboutSnippet: 'She is a girl and a talented idol.',
  });
});

test('caches the top-character page for repeated requests', async () => {
  let requests = 0;
  let now = 0;
  const httpCache = new HttpJsonCache({
    fetcher: async () => {
      requests++;
      return response({ data: [character(8, 'She is a princess.')] });
    },
    now: () => now,
  });
  const service = new WaifuService({
    httpCache,
    randomFn: () => 0,
  });

  await service.getRandomWaifu();
  now += 24 * 60 * 60 * 1000 - 1;
  await service.getRandomWaifu();
  assert.equal(requests, 1);
  now += 1;
  await service.getRandomWaifu();
  assert.equal(requests, 2);
});

test('requests a random top-character page within the 1-12 range', async () => {
  let requestedUrl = '';
  const service = new WaifuService({
    fetchImpl: async (input) => {
      requestedUrl = String(input);
      return response({ data: [character(9, 'She is a lady.')] });
    },
    randomFn: () => 0.999999,
  });

  await service.getRandomWaifu();
  assert.match(requestedUrl, /\/top\/characters\?page=12&limit=25$/);
});

test('uses random-character fallback and skips placeholder images', async () => {
  const urls: string[] = [];
  const service = new WaifuService({
    fetchImpl: async (input) => {
      const url = String(input);
      urls.push(url);
      if (url.includes('/top/characters')) {
        return response({ data: [character(1, 'He is a prince.')] });
      }
      if (urls.length === 2) {
        return response({ data: character(2, 'He is a prince.') });
      }
      if (urls.length === 3) {
        return response({
          data: character(
            3,
            'She is a princess.',
            'https://img.example/apple-touch-icon.png',
            'https://img.example/apple-touch-icon.png'
          ),
        });
      }
      return response({ data: character(4, 'She is a heroine.') });
    },
    randomFn: () => 0,
  });

  const result = await service.getRandomWaifu();
  assert.equal(result.malId, 4);
  assert.equal(urls.length, 4);
  assert.ok(urls[0]?.includes('/top/characters?page=1&limit=25'));
  assert.ok(urls.slice(1).every((url) => url.endsWith('/random/characters')));
});

test('surfaces Jikan HTTP errors', async () => {
  const service = new WaifuService({
    fetchImpl: async () => response({ message: 'rate limited' }, 429),
    randomFn: () => 0,
  });

  await assert.rejects(service.getRandomWaifu(), /HTTP 429/);
});

test('limits random-character fallback to three attempts', async () => {
  let requests = 0;
  const service = new WaifuService({
    fetchImpl: async (input) => {
      requests++;
      if (String(input).includes('/top/characters')) {
        return response({ data: [character(1, 'He is a prince.')] });
      }
      return response({
        data: character(
          2,
          'She is a princess.',
          'https://img.example/questionmark.jpg',
          'https://img.example/questionmark.jpg'
        ),
      });
    },
    randomFn: () => 0,
  });

  await assert.rejects(service.getRandomWaifu(), /3 percobaan/);
  assert.equal(requests, 4);
});
