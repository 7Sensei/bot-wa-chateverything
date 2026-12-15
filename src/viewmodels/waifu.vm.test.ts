import assert from 'node:assert/strict';
import test from 'node:test';
import { WaifuService } from '../models/waifu.service.js';
import { WaifuViewModel } from './waifu.vm.js';

function characterResponse() {
  return new Response(JSON.stringify({
    data: [{
      mal_id: 17,
      name: 'Sakura',
      name_kanji: '桜',
      images: {
        jpg: {
          image_url: 'https://images.example/sakura.jpg',
          large_image_url: 'https://images.example/sakura-large.jpg',
        },
      },
      about: 'She is a heroine.',
      favorites: 1234,
    }],
  }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function createViewModel(randomValues: number[]): WaifuViewModel {
  const service = new WaifuService({
    fetchImpl: async () => characterResponse(),
    randomFn: () => 0,
  });
  return new WaifuViewModel(service, () => randomValues.shift() ?? 0);
}

test('formats waifu details and includes mention metadata for a tagged target', async () => {
  const targetJid = '6281234567890:4@s.whatsapp.net';
  const result = await createViewModel([0.35, 0.7]).check({
    mentionedJids: [targetJid],
    senderName: 'Budi',
  });

  assert.match(result.text, /Cek Waifu: @6281234567890/);
  assert.match(result.text, /Sakura \(桜\)/);
  assert.match(result.text, /Kecocokan: \*35%\*/);
  assert.match(result.text, /Tipe kepribadian: \*Onee-san\*/);
  assert.match(result.text, /Favorit MAL: \*1\.234\*/);
  assert.match(result.text, /Bio: She is a heroine\./);
  assert.match(result.text, /https:\/\/myanimelist\.net\/character\/17/);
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
