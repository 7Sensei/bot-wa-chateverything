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
];

const pluginCommands = [
  'exif', 'amongus', 'au', 'impostor', 'bola', 'klasemen', 'jadwalbola', 'skorbola',
  'ff', 'freefire', 'cekff',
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

test('all menu combines core commands and plugin metadata while hiding private commands', () => {
  const result = buildMenuMessages('all', '.', [
    ...pluginCommands,
    'custom-plugin-command',
  ], pluginMenuEntries);

  assert.ok(result);
  assert.equal(result.messages.length, 1);
  assert.match(result.messages[0]!, /\.s\b/);
  assert.match(result.messages[0]!, /\.menu\b/);
  assert.match(result.messages[0]!, /\.exif\b/);
  assert.match(result.messages[0]!, /\.amongus`\s\/\s`\.au`\s\/\s`\.impostor`/);
  assert.match(result.messages[0]!, /\.bola`\s\/\s`\.klasemen`\s\/\s`\.jadwalbola`\s\/\s`\.skorbola`/);
  assert.match(result.messages[0]!, /\.custom-plugin-command\b/);
  assert.doesNotMatch(result.messages[0]!, /\.ff\b|\.freefire\b|\.cekff\b/i);
  assert.doesNotMatch(result.messages[0]!, /Tampilkan pack|Cek klasemen/);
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
    /\.feature-0\b.*Deskripsi fitur 0/.test(message)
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
    /\.new-feature`\s\/\s`\.new-feature-alias`.*Menjalankan fitur eksternal baru.*\.new-feature <argumen>/.test(message)
  ));
});

test('trivia plugin metadata appears in the menu with its answer deadline', () => {
  const result = buildMenuMessages('alldetail', '.', ['trivia'], [{
    command: 'trivia',
    category: 'Game dan trivia',
    description: 'Mulai trivia dengan waktu menjawab 3 menit.',
    usage: '.trivia',
  }]);

  assert.ok(result);
  assert.ok(result.messages.some((message) =>
    /\.trivia\b.*waktu menjawab 3 menit/.test(message)
  ));
});
