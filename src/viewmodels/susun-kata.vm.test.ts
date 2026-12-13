import assert from 'node:assert/strict';
import test from 'node:test';
import { CommandRouter } from './router.js';
import { SUSUN_KATA_WORDS, SusunKataViewModel } from './susun-kata.vm.js';

const groupJid = 'test-group@g.us';
const firstJid = '6281111111111@s.whatsapp.net';
const secondJid = '6282222222222@s.whatsapp.net';

function context(
  args: string[] = [],
  senderJid = firstJid,
  chatId = groupJid
) {
  return {
    chatId,
    command: 'susunkata',
    args,
    senderId: senderJid,
    senderJid,
    senderName: 'Pemain',
    isGroup: chatId.endsWith('@g.us'),
  };
}

function createFixture(roundDurationMs = 60_000) {
  const sent: { groupJid: string; text: string; mentions?: string[] }[] = [];
  const viewModel = new SusunKataViewModel(
    () => 0,
    async (targetGroup, text, mentions) => {
      sent.push({ groupJid: targetGroup, text, mentions });
    },
    roundDurationMs
  );
  return { viewModel, sent };
}

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

test('word bank contains at least fifty categorized words of five to ten letters', () => {
  assert.ok(SUSUN_KATA_WORDS.length >= 50);
  assert.ok(SUSUN_KATA_WORDS.every(({ word, category }) =>
    word.length >= 5 && word.length <= 10 && Boolean(category)
  ));
});

test('starts one group round with a non-identity scramble and ends on the fastest reply', () => {
  const { viewModel } = createFixture();
  const started = viewModel.handleCommand(context());
  assert.match(started.text, /Susun Kata — Buah & Makanan/);
  assert.match(started.text, /Waktu: \*60 detik\*/);
  assert.doesNotMatch(started.text, /ANGGUR/);
  assert.equal(viewModel.hasActiveRound(groupJid), true);

  const duplicate = viewModel.handleCommand(context([], secondJid));
  assert.match(duplicate.text, /ronde Susun Kata aktif/);

  const wrong = viewModel.handleNonPrefixAnswer(context([], secondJid), 'pisang');
  assert.match(wrong?.text || '', /Belum tepat/);
  assert.equal(viewModel.hasActiveRound(groupJid), true);

  const winner = viewModel.handleNonPrefixAnswer(context([], secondJid), 'ANGGUR');
  assert.match(winner?.text || '', /@6282222222222 menjadi yang tercepat/);
  assert.deepEqual(winner?.mentions, [secondJid]);
  assert.equal(viewModel.hasActiveRound(groupJid), false);
  viewModel.dispose();
});

test('accepts a prefixed answer and supports surrender', () => {
  const { viewModel } = createFixture();
  viewModel.handleCommand(context());
  const answer = viewModel.handleCommand(context(['anggur'], secondJid));
  assert.match(answer.text, /Benar!/);
  assert.deepEqual(answer.mentions, [secondJid]);

  viewModel.handleCommand(context());
  const surrendered = viewModel.handleCommand(context(['nyerah']));
  assert.match(surrendered.text, /Jawabannya: \*anggur\*/);
  assert.equal(viewModel.hasActiveRound(groupJid), false);
  viewModel.dispose();
});

test('only allows group games and keeps rounds independent by group', () => {
  const { viewModel } = createFixture();
  assert.match(
    viewModel.handleCommand(context([], firstJid, 'private@s.whatsapp.net')).text,
    /hanya bisa dimainkan di chat grup/
  );
  viewModel.handleCommand(context());
  viewModel.handleCommand(context([], secondJid, 'other-group@g.us'));
  assert.equal(viewModel.hasActiveRound(groupJid), true);
  assert.equal(viewModel.hasActiveRound('other-group@g.us'), true);
  viewModel.dispose();
  assert.equal(viewModel.hasActiveRound(groupJid), false);
  assert.equal(viewModel.hasActiveRound('other-group@g.us'), false);
});

test('router forwards a non-prefix reply guess only while a group round is active', async () => {
  const { viewModel } = createFixture();
  const router = new CommandRouter(
    undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, viewModel
  );
  viewModel.handleCommand(context());

  const result = await router.route({
    chatId: groupJid,
    senderId: secondJid,
    senderJid: secondJid,
    senderName: 'Penjawab',
    messageId: 'reply-answer',
    command: '',
    args: [],
    rawText: 'anggur',
    quotedText: '🔤 Susun Kata — Buah & Makanan',
    isGroup: true,
  });
  assert.equal(result.handled, true);
  assert.match(result.menuText || '', /@6282222222222 menjadi yang tercepat/);
  assert.deepEqual(result.mentions, [secondJid]);
  viewModel.dispose();
});

test('timeout reveals the word, while dispose clears its timer and session', async () => {
  const timed = createFixture(10);
  timed.viewModel.handleCommand(context());
  await wait(35);
  assert.equal(timed.viewModel.hasActiveRound(groupJid), false);
  assert.match(timed.sent[0]?.text || '', /Waktu Susun Kata habis/);
  assert.match(timed.sent[0]?.text || '', /anggur/);

  const disposed = createFixture(50);
  disposed.viewModel.handleCommand(context());
  disposed.viewModel.dispose();
  await wait(70);
  assert.equal(disposed.sent.length, 0);
  assert.equal(disposed.viewModel.hasActiveRound(groupJid), false);
});
