import assert from 'node:assert/strict';
import test from 'node:test';
import { SuitViewModel, type SuitContext } from './suit.vm.js';
import { CommandRouter } from './router.js';

const GROUP_JID = 'suit-test@g.us';

function playerContext(
  number: number,
  command = 'suit',
  overrides: Partial<SuitContext> = {}
): SuitContext {
  const jid = `628000000000${number}@s.whatsapp.net`;
  return {
    chatId: GROUP_JID,
    command,
    args: [],
    senderId: jid,
    senderJid: jid,
    participantJid: jid,
    dmJid: jid,
    senderName: `Pemain ${number}`,
    isGroup: true,
    ...overrides,
  };
}

function privateContext(number: number, choice: string): SuitContext {
  const jid = `628000000000${number}@s.whatsapp.net`;
  return {
    chatId: jid,
    command: choice,
    args: [],
    senderId: jid,
    senderJid: jid,
    participantJid: jid,
    dmJid: jid,
    isGroup: false,
  };
}

function createTimers() {
  const timers = new Map<ReturnType<typeof setTimeout>, { callback: () => void; delayMs: number }>();
  const setTimeoutFn = (callback: () => void, delayMs: number) => {
    const timer = setTimeout(() => undefined, 60_000);
    timers.set(timer, { callback, delayMs });
    return timer;
  };
  const clearTimeoutFn = (timer: ReturnType<typeof setTimeout>) => {
    timers.delete(timer);
    clearTimeout(timer);
  };
  return {
    timers,
    setTimeoutFn,
    clearTimeoutFn,
    async fire(delayMs: number): Promise<void> {
      const entry = [...timers.entries()].find(([, timer]) => timer.delayMs === delayMs);
      assert.ok(entry, `Expected a timer scheduled for ${delayMs}ms`);
      const [handle, timer] = entry;
      timers.delete(handle);
      clearTimeout(handle);
      timer.callback();
      await new Promise<void>((resolve) => setImmediate(resolve));
    },
  };
}

function createFixture(options: {
  timeoutMs?: number;
  sendDm?: (userJid: string, text: string) => Promise<boolean>;
} = {}) {
  const fakeTimers = createTimers();
  const groupMessages: { groupJid: string; text: string; mentions?: string[] }[] = [];
  const directMessages: { userJid: string; text: string }[] = [];
  const viewModel = new SuitViewModel(
    async (groupJid, text, mentions) => {
      groupMessages.push({ groupJid, text, mentions });
    },
    async (userJid, text) => {
      directMessages.push({ userJid, text });
      return options.sendDm ? options.sendDm(userJid, text) : true;
    },
    options.timeoutMs ?? 45_000,
    fakeTimers.setTimeoutFn,
    fakeTimers.clearTimeoutFn
  );
  return { viewModel, fakeTimers, groupMessages, directMessages };
}

async function startDuel(fixture: ReturnType<typeof createFixture>) {
  return fixture.viewModel.handleCommand(playerContext(1, 'suit', {
    mentionedJids: [playerContext(2).senderId],
  }));
}

test('validates group-only Suit challenges by mention or reply and blocks duplicate or self duels', async () => {
  const fixture = createFixture();
  assert.match((await fixture.viewModel.handleCommand(playerContext(1, 'suit', { isGroup: false }))).text, /harus dibuat di chat grup/i);
  assert.match((await fixture.viewModel.handleCommand(playerContext(1))).text, /Tantang lawan/);
  assert.match((await fixture.viewModel.handleCommand(playerContext(1, 'suit', {
    mentionedJids: [playerContext(1).senderId],
  }))).text, /tidak bisa menantang diri sendiri/i);

  const started = await startDuel(fixture);
  assert.match(started.text, /Duel Suit dimulai/);
  assert.equal(fixture.directMessages.length, 2);
  assert.equal(fixture.viewModel.hasPendingPlayer(playerContext(1).senderId), true);
  assert.match((await fixture.viewModel.handleCommand(playerContext(3, 'suit', {
    mentionedJids: [playerContext(2).senderId],
  }))).text, /sudah ada duel/i);
  fixture.viewModel.dispose();

  const replyFixture = createFixture();
  const reply = await replyFixture.viewModel.handleCommand(playerContext(1, 'suit', {
    quotedParticipant: playerContext(2).senderId,
  }));
  assert.match(reply.text, /Duel Suit dimulai/);
  replyFixture.viewModel.dispose();
});

test('collects private choices secretly and announces a winner with mentions', async () => {
  const fixture = createFixture();
  await startDuel(fixture);
  assert.equal(fixture.groupMessages.length, 0);
  assert.ok(fixture.directMessages.every(({ text }) => /rahasia/i.test(text)));
  assert.match((await fixture.viewModel.handlePrivateMessage(privateContext(1, 'BaTu')))?.text || '', /dicatat secara rahasia/);
  assert.equal(fixture.groupMessages.length, 0);

  const completed = await fixture.viewModel.handlePrivateMessage(privateContext(2, 'gunting'));
  assert.equal(completed?.groupSent, true);
  assert.equal(fixture.groupMessages.length, 1);
  assert.match(fixture.groupMessages[0]!.text, /@6280000000001 memilih \*batu\*/);
  assert.match(fixture.groupMessages[0]!.text, /@6280000000002 memilih \*gunting\*/);
  assert.match(fixture.groupMessages[0]!.text, /@6280000000001 menang/);
  assert.deepEqual(fixture.groupMessages[0]!.mentions, [
    playerContext(1).senderId,
    playerContext(2).senderId,
  ]);
  assert.equal(fixture.viewModel.hasPendingPlayer(playerContext(1).senderId), false);
  fixture.viewModel.dispose();
});

test('announces ties and ignores private choices from non-players', async () => {
  const fixture = createFixture();
  await startDuel(fixture);
  assert.equal(await fixture.viewModel.handlePrivateMessage(privateContext(3, 'batu')), null);
  await fixture.viewModel.handlePrivateMessage(privateContext(1, 'kertas'));
  await fixture.viewModel.handlePrivateMessage(privateContext(2, 'kertas'));
  assert.match(fixture.groupMessages[0]!.text, /berakhir seri/i);
  fixture.viewModel.dispose();
});

test('cancels a duel when a DM fails and accepts phone DM JIDs from LID participants', async () => {
  const failed = createFixture({
    sendDm: async (jid) => jid !== playerContext(2).senderId,
  });
  const result = await startDuel(failed);
  assert.match(result.text, /dibatalkan karena DM/i);
  assert.equal(failed.viewModel.hasPendingPlayer(playerContext(1).senderId), false);
  assert.equal(failed.fakeTimers.timers.size, 0);
  failed.viewModel.dispose();

  const lidFixture = createFixture();
  const lidContext = playerContext(1, 'suit', {
    participantJid: 'player-lid@lid',
    senderId: playerContext(1).senderId,
    senderJid: playerContext(1).senderId,
    dmJid: playerContext(1).senderId,
    mentionedJids: ['target-lid@lid'],
    quotedSenderJid: playerContext(2).senderId,
  });
  const lidResult = await lidFixture.viewModel.handleCommand(lidContext);
  assert.match(lidResult.text, /Duel Suit dimulai/);
  assert.deepEqual(lidFixture.directMessages.map(({ userJid }) => userJid), [
    playerContext(1).senderId,
    playerContext(2).senderId,
  ]);
  lidFixture.viewModel.dispose();
});

test('times out unfinished rounds and dispose clears active timers', async () => {
  const timeout = createFixture({ timeoutMs: 200 });
  await startDuel(timeout);
  await timeout.viewModel.handlePrivateMessage(privateContext(1, 'batu'));
  await timeout.fakeTimers.fire(200);
  assert.match(timeout.groupMessages[0]?.text || '', /waktu habis.*menang/i);
  assert.equal(timeout.viewModel.hasPendingPlayer(playerContext(2).senderId), false);

  const disposed = createFixture();
  await startDuel(disposed);
  assert.equal(disposed.fakeTimers.timers.size, 1);
  disposed.viewModel.dispose();
  assert.equal(disposed.fakeTimers.timers.size, 0);
});

test('routes private non-prefix Suit choices and suppresses duplicate group delivery', async () => {
  const fixture = createFixture();
  const router = new CommandRouter(
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, fixture.viewModel
  );
  await startDuel(fixture);

  const first = await router.route({
    ...privateContext(1, ''),
    command: '',
    args: [],
    rawText: 'batu',
    messageId: 'private-choice-1',
  });
  assert.equal(first.handled, true);
  assert.match(first.menuText || '', /dicatat secara rahasia/);
  const second = await router.route({
    ...privateContext(2, ''),
    command: '',
    args: [],
    rawText: 'gunting',
    messageId: 'private-choice-2',
  });
  assert.equal(second.handled, true);
  assert.equal(second.menuText, undefined);
  assert.equal(fixture.groupMessages.length, 1);
  fixture.viewModel.dispose();
});
