import assert from 'node:assert/strict';
import test from 'node:test';
import { ComedyViewModel } from './comedy.vm.js';

const senderJid = '6281111111111@s.whatsapp.net';
const targetJid = '6282222222222@s.whatsapp.net';

function context(rawInput = '') {
  return {
    rawInput,
    senderJid,
    senderName: 'Budi',
  };
}

test('hilih and mock transform command text or quoted text', () => {
  const viewModel = new ComedyViewModel(() => 0);
  const hilih = viewModel.handleCommandResult('hilih', context('Aku suka kamu'));
  assert.match(hilih.text, /Iki siki kimi/);

  const quotedHilih = viewModel.handleCommandResult('hilih', {
    ...context(),
    quotedText: 'Halo Dunia!',
  });
  assert.match(quotedHilih.text, /Hili Dinii!/);

  const mock = viewModel.handleCommandResult('mock', context('aku suka kamu'));
  assert.match(mock.text, /aKu SuKa KaMu/);
  const alias = viewModel.handleCommandResult('spongebob', {
    ...context(),
    quotedText: 'pesan dibalas',
  });
  assert.match(alias.text, /pEsAn DiBaLaS/);

  assert.match(viewModel.handleCommandResult('hilih', context()).text, /Gunakan \*\.hilih/);
  assert.match(viewModel.handleCommandResult('mock', context()).text, /Gunakan \*\.mock/);
});

test('roast and gombal resolve mention, reply, manual name, and sender fallback', () => {
  const viewModel = new ComedyViewModel(() => 0);
  const roastMention = viewModel.handleCommandResult('roast', {
    ...context(),
    mentionedJids: [targetJid],
  });
  assert.match(roastMention.text, /Roast Tongkrongan untuk @6282222222222/);
  assert.deepEqual(roastMention.mentions, [targetJid]);

  const roastReply = viewModel.handleCommandResult('roast', {
    ...context(),
    quotedSenderJid: targetJid,
  });
  assert.match(roastReply.text, /untuk @6282222222222/);
  assert.deepEqual(roastReply.mentions, [targetJid]);

  const gombalName = viewModel.handleCommandResult('gombal', context('Siti'));
  assert.match(gombalName.text, /Gombalan Receh untuk Siti/);
  assert.equal(gombalName.mentions, undefined);

  const gombalSelf = viewModel.handleCommandResult('gombal', context());
  assert.match(gombalSelf.text, /untuk @6281111111111/);
  assert.deepEqual(gombalSelf.mentions, [senderJid]);
});

test('pantun returns four lines and siapa selects and mentions a group participant', () => {
  const viewModel = new ComedyViewModel(() => 0.999);
  const pantun = viewModel.handleCommandResult('pantun', context());
  const pantunBody = pantun.text.split('\n\n')[1] || '';
  assert.equal(pantunBody.split('\n').length, 4);

  const selected = viewModel.handleCommandResult('siapa', {
    ...context('yang paling beban pas mabar?'),
    isGroup: true,
    groupParticipantJids: [senderJid, targetJid],
  });
  assert.match(selected.text, /yang paling beban pas mabar\?/);
  assert.match(selected.text, /@6282222222222/);
  assert.deepEqual(selected.mentions, [targetJid]);
});

test('siapa requires a group and question, and falls back to the sender without metadata', () => {
  const viewModel = new ComedyViewModel(() => 0);
  assert.match(
    viewModel.handleCommandResult('siapa', context('siapa paling lucu?')).text,
    /hanya bisa digunakan di grup/
  );
  assert.match(
    viewModel.handleCommandResult('siapa', { ...context(), isGroup: true }).text,
    /Sertakan pertanyaan/
  );
  const fallback = viewModel.handleCommandResult('siapa', {
    ...context('siapa paling lucu?'),
    isGroup: true,
  });
  assert.match(fallback.text, /@6281111111111/);
  assert.deepEqual(fallback.mentions, [senderJid]);
});
