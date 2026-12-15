import assert from 'node:assert/strict';
import test from 'node:test';
import { WaifuService } from '../models/waifu.service.js';
import { WaifuViewModel } from './waifu.vm.js';

function response(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function createViewModel(
  randomValues: number[],
  fetchImpl: typeof fetch = async () => response({
    data: {
      Page: {
        characters: [{
          id: 17,
          name: { full: 'Sakura', native: '桜' },
          gender: 'Female',
          favourites: 1234,
          siteUrl: 'https://anilist.co/character/17',
          image: {
            large: 'https://images.example/sakura-large.jpg',
            medium: 'https://images.example/sakura.jpg',
          },
          media: {
            nodes: [{ title: { romaji: 'Sakura Anime', english: 'Sakura Series' } }],
          },
        }],
      },
    },
  })
): WaifuViewModel {
  const service = new WaifuService({
    fetchImpl,
    randomFn: () => 0,
  });
  return new WaifuViewModel(service, () => randomValues.shift() ?? 0);
}

test('formats AniList details and mention metadata for a tagged target', async () => {
  const targetJid = '6281234567890:4@s.whatsapp.net';
  const result = await createViewModel([0.35, 0.7]).check({
    mentionedJids: [targetJid],
    senderName: 'Budi',
  });

  assert.match(result.text, /Cek Waifu: @6281234567890/);
  assert.match(result.text, /Sakura \(桜\)/);
  assert.match(result.text, /📺 Anime: \*Sakura Series\*/);
  assert.doesNotMatch(result.text, /Asal Anime:/);
  assert.match(result.text, /Kecocokan: \*35%\*/);
  assert.match(result.text, /Tipe kepribadian: \*Onee-san\*/);
  assert.match(result.text, /Favorit AniList: \*1\.234\*/);
  assert.match(result.text, /https:\/\/anilist\.co\/character\/17/);
  assert.equal(result.imageUrl, 'https://images.example/sakura-large.jpg');
  assert.deepEqual(result.mentions, [targetJid]);
});

test('uses a supplied name or sender name when no mention is present', async () => {
  const named = await createViewModel([0, 0]).check({
    targetName: 'Siti',
    senderName: 'Budi',
  });
  assert.match(named.text, /Cek Waifu: Siti/);
  assert.equal(named.mentions, undefined);

  const sender = await createViewModel([0, 0]).check({ senderName: 'Budi' });
  assert.match(sender.text, /Cek Waifu: Budi/);
});

test('uses a quoted sender as a tagged target only when there is no explicit target', async () => {
  const quotedSenderJid = '6289988776655:7@s.whatsapp.net';
  const quoted = await createViewModel([0, 0]).check({
    quotedSenderJid,
    senderName: 'Budi',
  });
  assert.match(quoted.text, /Cek Waifu: @6289988776655/);
  assert.deepEqual(quoted.mentions, [quotedSenderJid]);

  const named = await createViewModel([0, 0]).check({
    targetName: 'Siti',
    quotedSenderJid,
  });
  assert.match(named.text, /Cek Waifu: Siti/);
  assert.equal(named.mentions, undefined);

  const mentionedJid = '6281112223333@s.whatsapp.net';
  const mentioned = await createViewModel([0, 0]).check({
    mentionedJids: [mentionedJid],
    targetName: 'Rina',
    quotedSenderJid,
  });
  assert.match(mentioned.text, /Cek Waifu: @6281112223333/);
  assert.deepEqual(mentioned.mentions, [mentionedJid]);
});

test('shows Nekos.best fallback source without AniList-only details', async () => {
  const result = await createViewModel([0, 0], async (_input, init) => init?.method === 'POST'
    ? response({ message: 'unavailable' }, 503)
    : response({
      results: [{
        artist_name: 'Fallback Waifu',
        url: 'https://nekos.best/fallback.jpg',
        source_url: 'https://example.com/fallback-source',
      }],
    })).check({ targetName: 'Dewi' });

  assert.match(result.text, /Cek Waifu: Dewi/);
  assert.match(result.text, /Fallback Waifu/);
  assert.doesNotMatch(result.text, /Anime:|Favorit AniList/);
  assert.match(result.text, /https:\/\/example\.com\/fallback-source/);
  assert.equal(result.imageUrl, 'https://nekos.best/fallback.jpg');
});

test('propagates failure when neither source can provide a waifu', async () => {
  const viewModel = createViewModel([0, 0], async () => response({}, 503));
  await assert.rejects(viewModel.check({ senderName: 'Budi' }), /HTTP 503/);
});
