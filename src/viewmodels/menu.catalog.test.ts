import assert from 'node:assert/strict';
import test from 'node:test';
import type { PluginMenuEntry } from '../plugins/plugin.types.js';
import { buildMenuMessages } from './menu.catalog.js';

const pluginMenuEntries: PluginMenuEntry[] = [
  {
    command: 'exif',
    category: 'Stiker dan media',
    description: 'Tampilkan pack dan pembuat stiker.',
  },
  {
    command: 'amongus',
    aliases: ['au', 'impostor'],
    category: 'Hiburan & Fun',
    description: 'Main Among Us dengan peran rahasia.',
  },
  {
    command: 'bola',
    aliases: ['klasemen', 'jadwalbola', 'skorbola'],
    category: 'Olahraga & Sepak Bola',
    description: 'Cek klasemen, jadwal, dan skor sepak bola.',
  },
  {
    command: 'ff',
    aliases: ['freefire', 'cekff'],
    category: 'Hiburan & Fun',
    description: 'Cek profil Free Fire.',
    icon: '🔥',
  },
  {
    command: 'cekwaifu',
    aliases: ['waifu'],
    category: 'Hiburan & Fun',
    description: 'Cek kecocokan waifu dari MyAnimeList.',
    icon: '💖',
  },
  {
    command: 'cekkhodam',
    aliases: [
      'cekiman', 'cekdosa', 'cekmasadepan', 'cekkaya', 'cekmental', 'cekstress', 'cekhoki',
    ],
    category: 'Hiburan & Fun',
    description: 'Cek dan ramal dengan hasil acak.',
    icon: '🎲',
  },
  {
    command: 'ship',
    category: 'Hiburan & Fun',
    description: 'Pasangkan dua anggota grup.',
    icon: '💞',
    groupOnly: true,
  },
];

const pluginCommands = [
  'exif', 'amongus', 'au', 'impostor', 'bola', 'klasemen', 'jadwalbola', 'skorbola',
  'ff', 'freefire', 'cekff', 'cekwaifu', 'waifu',
  'cekkhodam', 'cekiman', 'cekdosa', 'cekmasadepan', 'cekkaya', 'cekmental', 'cekstress', 'cekhoki',
  'ship',
];

test('default menu lists core and registered plugin categories without command details', () => {
  const result = buildMenuMessages(undefined, '.', pluginCommands, pluginMenuEntries);

  assert.ok(result);
  assert.equal(result.messages.length, 1);
  assert.match(result.messages[0]!, /Stiker dan media/);
  assert.match(result.messages[0]!, /Game dan trivia/);
  assert.match(result.messages[0]!, /Hiburan & Fun/);
  assert.match(result.messages[0]!, /Olahraga & Sepak Bola/);
  assert.doesNotMatch(result.messages[0]!, /\.s\b|Ubah gambar/i);
  assert.doesNotMatch(result.messages[0]!, /Free Fire|freefire/i);
});

test('all menu renders core icons and registered plugin metadata', () => {
  const result = buildMenuMessages('all', '.', [
    ...pluginCommands,
    'custom-plugin-command',
  ], pluginMenuEntries);

  assert.ok(result);
  assert.equal(result.messages.length, 1);
  assert.match(result.messages[0]!, /\.s\b/);
  assert.match(result.messages[0]!, /\.menu\b/);
  assert.match(result.messages[0]!, /📋 `\.menu`/);
  assert.match(result.messages[0]!, /❓ `\.help` \/ `\.bantuan`/);
  assert.match(result.messages[0]!, /\.exif\b/);
  assert.match(result.messages[0]!, /\.amongus`\s\/\s`\.au`\s\/\s`\.impostor`/);
  assert.match(result.messages[0]!, /\.bola`\s\/\s`\.klasemen`\s\/\s`\.jadwalbola`\s\/\s`\.skorbola`/);
  assert.match(result.messages[0]!, /\.custom-plugin-command\b/);
  assert.match(result.messages[0]!, /🔥 `\.ff` \/ `\.freefire` \/ `\.cekff`/);
  assert.match(result.messages[0]!, /💖 `\.cekwaifu` \/ `\.waifu`/);
  assert.match(result.messages[0]!, /🎲 `\.cekkhodam`/);
  assert.match(result.messages[0]!, /💞 `\.ship`/);
  assert.doesNotMatch(result.messages[0]!, /Tampilkan pack|Cek klasemen/);
  const itemLines = result.messages[0]!.split('\n').filter((line) => line.startsWith('• '));
  assert.ok(itemLines.length > 0);
  assert.ok(itemLines.every((line) => /^• [^\s]+ `/.test(line)));
});

test('detailed menu includes descriptions and splits long output', () => {
  const manyEntries = Array.from({ length: 40 }, (_, index) => ({
    command: `feature-${index}`,
    category: 'Fitur tambahan',
    description: `Deskripsi fitur ${index}: ${'keterangan '.repeat(8)}`,
  }));
  const commands = manyEntries.map((entry) => entry.command);
  const result = buildMenuMessages('alldetail', '.', commands, manyEntries);

  assert.ok(result);
  assert.ok(result.messages.length > 1);
  assert.match(result.messages[0]!, /Semua command dan ringkasan \(1\//);
  assert.ok(result.messages.some((message) =>
    /✨ `\.feature-0`.*Deskripsi fitur 0/.test(message)
  ));
});

test('unknown menu mode is rejected', () => {
  assert.equal(buildMenuMessages('invalid', '.', []), null);
});

test('a newly registered menu entry appears without catalog changes', () => {
  const result = buildMenuMessages('alldetail', '.', ['new-feature', 'new-feature-alias'], [{
    command: 'new-feature',
    aliases: ['new-feature-alias'],
    category: 'Fitur baru',
    description: 'Menjalankan fitur eksternal baru.',
    usage: '.new-feature <argumen>',
  }]);

  assert.ok(result);
  assert.ok(result.messages.some((message) => /\*Fitur baru\*/.test(message)));
  assert.ok(result.messages.some((message) =>
    /✨ `\.new-feature`\s\/\s`\.new-feature-alias`.*Menjalankan fitur eksternal baru.*\.new-feature <argumen>/.test(message)
  ));
});

test('trivia plugin metadata appears in the menu with its answer deadline', () => {
  const result = buildMenuMessages('alldetail', '.', ['trivia'], [{
    command: 'trivia',
    category: 'Game dan trivia',
    description: 'Mulai trivia dengan waktu menjawab 3 menit.',
    usage: '.trivia',
    icon: '🧠',
  }]);

  assert.ok(result);
  assert.ok(result.messages.some((message) =>
    /🧠 `\.trivia`.*waktu menjawab 3 menit/.test(message)
  ));
});

test('menu icons fall back to command or category for custom entries', () => {
  const result = buildMenuMessages('alldetail', '.', ['unknown-command', 'ff', 'new-anime'], [
    {
      command: 'unknown-command',
      category: 'Fitur eksperimental',
      description: 'Perintah kustom.',
    },
    {
      command: 'ff',
      category: 'Game',
      description: 'Perintah dengan ikon berdasarkan nama.',
    },
    {
      command: 'new-anime',
      category: 'MyAnimeList',
      description: 'Fallback ikon kategori.',
    },
  ]);

  assert.ok(result);
  assert.ok(result.messages.some((message) => /✨ `\.unknown-command`/.test(message)));
  assert.ok(result.messages.some((message) => /🔥 `\.ff`/.test(message)));
  assert.ok(result.messages.some((message) => /🎌 `\.new-anime`/.test(message)));
});
