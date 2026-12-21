import assert from 'node:assert/strict';
import test from 'node:test';
import { FunCheckViewModel } from './fun-check.vm.js';

const firstJid = '6281111111111@s.whatsapp.net';
const secondJid = '6282222222222@s.whatsapp.net';

function context(rawInput = '') {
  return {
    rawInput,
    senderJid: firstJid,
    senderName: 'Budi',
  };
}

test('khodam returns a funny name, element, power, side effect and target mention', () => {
  const viewModel = new FunCheckViewModel(() => 0.5);
  const result = viewModel.handleCommandResult('cekkhodam', {
    ...context(),
    mentionedJids: [secondJid],
  });

  assert.match(result.text, /Khodam @6282222222222/);
  assert.match(result.text, /Elemen: \*(Api|Es|Listrik|Angin|Tanah|Bayangan|Wi-Fi)\*/);
  assert.match(result.text, /Kesaktian: \*\d{1,3}%\*/);
  assert.match(result.text, /Efeknya:/);
  assert.deepEqual(result.mentions, [secondJid]);

  const byName = viewModel.handleCommandResult('cekkhodam', {
    ...context('Budi'),
  });
  assert.match(byName.text, /Khodam Budi/);
  assert.equal(byName.mentions, undefined);
});

test('jodoh pairs two mentions and returns both mention JIDs', () => {
  const result = new FunCheckViewModel(() => 0.5).handleCommandResult(
    'cekjodoh',
    { ...context(), mentionedJids: [firstJid, secondJid] }
  );
  assert.match(result.text, /@6281111111111 💘 @6282222222222/);
  assert.match(result.text, /Cocok: \*\d{1,3}%\*/);
  assert.match(result.text, /❤️|🖤/);
  assert.match(result.text, /Kelihatannya:/);
  assert.match(result.text, /Kayaknya|Kalau pergi|Salah satu|Makin cocok|Jangan cuma|Bisa jadi/);
  assert.deepEqual(result.mentions, [firstJid, secondJid]);
});

test('jodoh pairs the sender with one mention or a replied-to sender', () => {
  const viewModel = new FunCheckViewModel(() => 0.2);
  const mentioned = viewModel.handleCommandResult('cekjodoh', {
    ...context(),
    mentionedJids: [secondJid],
  });
  assert.match(mentioned.text, /@6281111111111 💘 @6282222222222/);
  assert.deepEqual(mentioned.mentions, [firstJid, secondJid]);

  const replied = viewModel.handleCommandResult('cekjodoh', {
    ...context(),
    quotedSenderJid: secondJid,
  });
  assert.match(replied.text, /@6281111111111 💘 @6282222222222/);
  assert.deepEqual(replied.mentions, [firstJid, secondJid]);
});

test('jodoh parses two manual names and pairs one name with the sender', () => {
  const viewModel = new FunCheckViewModel(() => 0.8);
  const twoNames = viewModel.handleCommandResult('cekjodoh', {
    ...context('Budi & Siti'),
  });
  assert.match(twoNames.text, /Budi 💘 Siti/);
  assert.equal(twoNames.mentions, undefined);

  const oneName = viewModel.handleCommandResult('cekjodoh', {
    ...context('Siti'),
  });
  assert.match(oneName.text, /@6281111111111 💘 Siti/);
  assert.deepEqual(oneName.mentions, [firstJid]);

  for (const names of ['Budi dan Siti', 'Budi, Siti']) {
    const result = viewModel.handleCommandResult('cekjodoh', {
      ...context(names),
    });
    assert.match(result.text, /Budi 💘 Siti/);
  }
});

test('bucin, sultan and sabar use casual diagnoses and ten-box bars', () => {
  const viewModel = new FunCheckViewModel(() => 0.5);
  const checks = [
    ['cekbucin', 'Cek Bucin', 'Lumayan bucin'],
    ['ceksultan', 'Cek Sultan', 'Cukup aman'],
    ['ceksabar', 'Cek Kesabaran', 'Cukup tenang'],
  ] as const;

  for (const [command, title, diagnosis] of checks) {
    const result = viewModel.handleCommandResult(command, context());
    assert.match(result.text, new RegExp(title));
    assert.match(result.text, /\[▓{5}░{5}\]/);
    assert.match(result.text, new RegExp(diagnosis, 'i'));
    assert.deepEqual(result.mentions, [firstJid]);
  }
});

test('apakah and kapan answer supplied questions and explain when the question is missing', () => {
  const viewModel = new FunCheckViewModel(() => 0);
  const answer = viewModel.handleCommandResult('apakah', {
    ...context('besok hujan?'),
  });
  assert.match(answer.text, /Pertanyaan: besok hujan\?/);
  assert.match(answer.text, /Jawaban:/);

  const when = viewModel.handleCommandResult('kapan', {
    ...context('gajian?'),
  });
  assert.match(when.text, /Ramalan Waktu/);
  assert.match(when.text, /Pertanyaan: gajian\?/);
  assert.match(when.text, /Jawaban:/);

  assert.match(
    viewModel.handleCommandResult('apakah', context()).text,
    /Sertakan pertanyaan.*\.apakah besok hujan/
  );
  assert.match(
    viewModel.handleCommandResult('kapan', context()).text,
    /Sertakan hal.*\.kapan gajian/
  );
});

test('random scores include both zero and one hundred boundaries', () => {
  const lowest = new FunCheckViewModel(() => 0)
    .handleCommandResult('ceksabar', context());
  assert.match(lowest.text, /Skor: \*0%\*/);
  assert.match(lowest.text, /\[░{10}\]/);

  const highest = new FunCheckViewModel(() => 1)
    .handleCommandResult('ceksabar', context());
  assert.match(highest.text, /Skor: \*100%\*/);
  assert.match(highest.text, /\[▓{10}\]/);
});

test('cekiman reports complementary percentages and angel notes', () => {
  const viewModel = new FunCheckViewModel(() => 0.5);
  const result = viewModel.handleCommandResult('cekiman', context('Siti'));
  assert.match(result.text, /Cek Iman Siti/);
  assert.match(result.text, /Iman: \*50%\* \| Dosa: \*50%\*/);
  assert.match(result.text, /Catatan:/);

  const target = viewModel.handleCommandResult('cekiman', {
    ...context(),
    mentionedJids: [secondJid],
  });
  assert.match(target.text, /Cek Iman @6282222222222/);
  assert.deepEqual(target.mentions, [secondJid]);

  const boundary = new FunCheckViewModel(() => 1)
    .handleCommandResult('cekiman', context());
  assert.match(boundary.text, /Iman: \*100%\* \| Dosa: \*0%\*/);
});

test('removed duplicate command names are no longer recognized', () => {
  const viewModel = new FunCheckViewModel(() => 0.5);
  for (const command of ['khodam', 'jodoh', 'cekdosa']) {
    assert.deepEqual(viewModel.handleCommandResult(command, context()), {
      text: 'Perintah hiburan tidak dikenal.',
    });
  }
});

test('cekmasadepan and cekkaya include profession, absurd wealth and life trial', () => {
  const viewModel = new FunCheckViewModel(() => 0.5);
  const result = viewModel.handleCommandResult('cekmasadepan', context('Siti'));
  assert.match(result.text, /Ramalan Masa Depan Siti — Tahun 2030/);
  assert.match(result.text, /Profesi:/);
  assert.match(result.text, /Estimasi kekayaan:/);
  assert.match(result.text, /Ujian hidup:/);

  const alias = viewModel.handleCommandResult('cekkaya', context());
  assert.match(alias.text, /Ramalan Masa Depan Budi/);
});

test('cekmental and cekstress use casual wording and keep the medical disclaimer', () => {
  const viewModel = new FunCheckViewModel(() => 0.5);
  const result = viewModel.handleCommandResult('cekmental', context());
  assert.match(result.text, /Cek Mental Budi/);
  assert.match(result.text, /Stres: \*50%\*/);
  assert.match(result.text, /Lagi ngerasa:/);
  assert.match(result.text, /Kebayangnya:/);
  assert.match(result.text, /Biar enakan:/);
  assert.match(result.text, /bukan diagnosis atau saran medis/);

  const target = viewModel.handleCommandResult('cekstress', {
    ...context(),
    mentionedJids: [secondJid],
  });
  assert.match(target.text, /Cek Mental @6282222222222/);
  assert.deepEqual(target.mentions, [secondJid]);
});

test('cekhoki includes bounded luck, a lucky number, colors and a warning', () => {
  const result = new FunCheckViewModel(() => 0.5)
    .handleCommandResult('cekhoki', context());
  assert.match(result.text, /Cek Hoki Budi Hari Ini/);
  assert.match(result.text, /Peluang hoki: \*50%\*/);
  assert.match(result.text, /Angka hoki: \*50\*/);
  assert.match(result.text, /Warna hoki:/);
  assert.match(result.text, /Warna sial:/);
  assert.match(result.text, /⚠️ (Hati-hati|Jangan taruh|Kalau antre|Cek dulu|Jangan bilang)/);

  const boundary = new FunCheckViewModel(() => 0)
    .handleCommandResult('cekhoki', context());
  assert.match(boundary.text, /Peluang hoki: \*0%\*/);
});

test('the requested fun checks avoid stiff/formal labels', () => {
  const viewModel = new FunCheckViewModel(() => 0.5);
  const outputs = [
    'cekkhodam',
    'cekjodoh',
    'cekbucin',
    'ceksultan',
    'ceksabar',
    'cekiman',
    'cekmental',
    'cekhoki',
  ].map((command) => viewModel.handleCommandResult(command, context()).text);

  for (const output of outputs) {
    assert.doesNotMatch(
      output,
      /Efek samping:|Catatan Malaikat:|Kadar Kebucinan|Kesultanan Dompet|Tingkat Kesabaran|Status kewarasan:|Diagnosis ngawur:|Resep obat kocak:|Ramalan:/
    );
  }
});
