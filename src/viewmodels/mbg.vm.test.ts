import assert from 'node:assert/strict';
import test from 'node:test';
import { HokHeroService, type HokHeroServiceConfig } from '../models/hok-hero.service.js';
import { MbgViewModel } from './mbg.vm.js';

const config: HokHeroServiceConfig = {
  supabaseUrl: 'https://project.supabase.co',
  supabaseAnonKey: 'sb_publishable_test',
  supabaseHokBucket: 'assets-hok-female',
  supabaseHokPrefix: 'heroes',
};

function createViewModel(random: () => number = () => 0) {
  const service = new HokHeroService({
    config,
    random: () => 0,
    fetchImpl: async (_input, init) => {
      const body = JSON.parse(String(init?.body)) as { prefix: string };
      return new Response(JSON.stringify(body.prefix === 'heroes'
        ? [{ id: null, name: 'Cai Yan' }]
        : [{ id: 'skin', name: '2.jpg' }]), {
        headers: { 'content-type': 'application/json' },
      });
    },
  });
  return new MbgViewModel(service, random);
}

test('formats a casual caption for the sender and offers varied text', async () => {
  const result = await createViewModel(() => 0.5).check({ senderName: 'Nina' });
  assert.match(result.text, /Nina/);
  assert.match(result.text, /Cai Yan/);
  assert.match(result.text, /Skin 2/);
  assert.equal(result.imageUrl, 'https://project.supabase.co/storage/v1/object/public/assets-hok-female/heroes/Cai%20Yan/2.jpg');
  assert.equal(result.mentions, undefined);
  assert.doesNotMatch(result.text, /Berdasarkan penerawangan|Terdeteksi|—/);
});

test('prioritizes an explicit mention over text and reply targets', async () => {
  const result = await createViewModel().check({
    targetName: 'nama teks',
    mentionedJids: ['628111@s.whatsapp.net'],
    quotedSenderJid: '628222@s.whatsapp.net',
    senderName: 'Pengirim',
  });
  assert.match(result.text, /@628111/);
  assert.doesNotMatch(result.text, /nama teks|@628222/);
  assert.deepEqual(result.mentions, ['628111@s.whatsapp.net']);
});

test('uses explicit target text before reply and sender fallback', async () => {
  const result = await createViewModel().check({
    targetName: '  Nama Target ',
    quotedSenderJid: '628222@s.whatsapp.net',
    senderName: 'Pengirim',
  });
  assert.match(result.text, /Nama Target/);
  assert.equal(result.mentions, undefined);
});

test('uses quoted sender as tagged target when there is no explicit target', async () => {
  const result = await createViewModel().check({
    quotedSenderJid: '628222:4@s.whatsapp.net',
    senderName: 'Pengirim',
  });
  assert.match(result.text, /@628222/);
  assert.deepEqual(result.mentions, ['628222:4@s.whatsapp.net']);
});

test('falls back to the sender name without mention metadata', async () => {
  const result = await createViewModel().check({ senderName: 'Pengirim' });
  assert.match(result.text, /Pengirim/);
  assert.equal(result.mentions, undefined);
});
