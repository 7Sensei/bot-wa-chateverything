import assert from 'node:assert/strict';
import test from 'node:test';
import { HokHeroService, type HokHeroServiceConfig } from '../models/hok-hero.service.js';
import type { HokHeroMetadataProvider } from '../models/hok-hero-metadata.js';
import { MbgViewModel } from './mbg.vm.js';

const config: HokHeroServiceConfig = {
  supabaseUrl: 'https://project.supabase.co',
  supabaseAnonKey: 'sb_publishable_test',
  supabaseHokBucket: 'assets-hok-female',
  supabaseHokPrefix: 'heroes',
};

function createViewModel(
  random: () => number = () => 0,
  metadata?: HokHeroMetadataProvider,
  folder = 'Cai Yan'
) {
  const service = new HokHeroService({
    config,
    metadata,
    random: () => 0,
    fetchImpl: async (_input, init) => {
      const body = JSON.parse(String(init?.body)) as { prefix: string };
      return new Response(JSON.stringify(body.prefix === 'heroes'
        ? [{ id: null, name: folder }]
        : [{ id: 'skin', name: '2.jpg' }]), {
        headers: { 'content-type': 'application/json' },
      });
    },
  });
  return new MbgViewModel(service, random);
}

test('formats a complete HOK detail card in the cekwaifu style without source or skin details', async () => {
  const result = await createViewModel(() => 0, {
    'Cai Yan': {
      cnName: '蔡文姬',
      role: 'Support',
      lanes: ['Roaming'],
      focus: 'Buff Support',
      specialty: 'Team Buffs/Recovery',
      region: 'Three Kingdoms',
      location: 'Wei Capital',
      faction: 'Wei',
      identity: 'Musical Prodigy',
      species: 'Human',
      height: '104/180 cm',
    },
  }).check({ senderName: 'Nina' });

  assert.equal(result.text, [
    '💖 Cek MBG: Nina',
    '',
    '🌸 Hero: *Cai Yan* (蔡文姬)',
    '⚔️ Role: *Support* (Roaming)',
    '🎯 Spesialisasi: *Buff Support · Team Buffs/Recovery*',
    '🗺️ Wilayah: *Three Kingdoms (Wei Capital) · Wei*',
    '🎭 Identitas: *Musical Prodigy*',
    '📏 Profil: *Human · 104/180 cm*',
    '💞 Kecocokan: *1%*',
  ].join('\n'));
  assert.doesNotMatch(result.text, /🔗|https?:\/\/|👗 Skin:|Skin\s/i);
  assert.equal(result.imageUrl, 'https://project.supabase.co/storage/v1/object/public/assets-hok-female/heroes/Cai%20Yan/2.jpg');
  assert.equal(result.mentions, undefined);
});

test('hides metadata rows for a hero without metadata', async () => {
  const result = await createViewModel(() => 0.99, undefined, 'Unknown Hero')
    .check({ senderName: 'Nina' });

  assert.equal(result.text, [
    '💖 Cek MBG: Nina',
    '',
    '🌸 Hero: *Unknown Hero*',
    '💞 Kecocokan: *100%*',
  ].join('\n'));
  assert.doesNotMatch(result.text, /undefined|null|None|https?:\/\/|👗 Skin:|🔗/i);
});

test('omits empty and sentinel metadata values while retaining available fields', async () => {
  const result = await createViewModel(() => 0.5, {
    'Cai Yan': {
      cnName: 'None',
      role: '-',
      lanes: ['None', ' - '],
      focus: '',
      specialty: 'undefined',
      region: 'null',
      location: 'None',
      faction: '-',
      identity: '   ',
      species: 'Human',
    },
  }).check({ senderName: 'Nina' });

  assert.equal(result.text, [
    '💖 Cek MBG: Nina',
    '',
    '🌸 Hero: *Cai Yan*',
    '📏 Profil: *Human*',
    '💞 Kecocokan: *51%*',
  ].join('\n'));
  assert.doesNotMatch(result.text, /undefined|null|None| - |—/i);
});

test('prioritizes an explicit mention over text and reply targets', async () => {
  const result = await createViewModel().check({
    targetName: 'nama teks',
    mentionedJids: ['628111@s.whatsapp.net'],
    quotedSenderJid: '628222@s.whatsapp.net',
    senderName: 'Pengirim',
  });
  assert.match(result.text, /Cek MBG: @628111/);
  assert.doesNotMatch(result.text, /nama teks|@628222/);
  assert.deepEqual(result.mentions, ['628111@s.whatsapp.net']);
});

test('uses explicit target text before reply and sender fallback', async () => {
  const result = await createViewModel().check({
    targetName: '  Nama Target ',
    quotedSenderJid: '628222@s.whatsapp.net',
    senderName: 'Pengirim',
  });
  assert.match(result.text, /Cek MBG: Nama Target/);
  assert.equal(result.mentions, undefined);
});

test('uses quoted sender as tagged target when there is no explicit target', async () => {
  const result = await createViewModel().check({
    quotedSenderJid: '628222:4@s.whatsapp.net',
    senderName: 'Pengirim',
  });
  assert.match(result.text, /Cek MBG: @628222/);
  assert.deepEqual(result.mentions, ['628222:4@s.whatsapp.net']);
});

test('falls back to the sender name without mention metadata', async () => {
  const result = await createViewModel().check({ senderName: 'Pengirim' });
  assert.match(result.text, /Cek MBG: Pengirim/);
  assert.equal(result.mentions, undefined);
});
