import assert from 'node:assert/strict';
import test from 'node:test';
import { createBotContainer } from '../core/container.js';
import { Connect4ViewModel, type Connect4Context } from './connect4.vm.js';

const GROUP_JID = 'connect4-test@g.us';

function playerContext(
  number: number,
  args: string[] = [],
  overrides: Partial<Connect4Context> = {}
): Connect4Context {
  const jid = `628000000000${number}@s.whatsapp.net`;
  return {
    chatId: GROUP_JID,
    command: 'c4',
    args,
    senderId: jid,
    senderJid: jid,
    participantJid: jid,
    dmJid: jid,
    senderName: `Pemain ${number}`,
    isGroup: true,
    ...overrides,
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

function createFixture(timeoutMs = 60_000) {
  const fakeTimers = createTimers();
  const groupMessages: { groupJid: string; text: string; mentions?: string[] }[] = [];
  const viewModel = new Connect4ViewModel(
    async (groupJid, text, mentions) => {
      groupMessages.push({ groupJid, text, mentions });
    },
    timeoutMs,
    fakeTimers.setTimeoutFn,
    fakeTimers.clearTimeoutFn
  );
  return { viewModel, fakeTimers, groupMessages };
}

async function startGame(fixture: ReturnType<typeof createFixture>): Promise<void> {
  await fixture.viewModel.handleCommand(playerContext(1, [], {
    mentionedJids: [playerContext(2).senderId],
  }));
}

async function play(
  viewModel: Connect4ViewModel,
  columns: readonly number[]
): Promise<string> {
  let resultText = '';
  for (const [index, column] of columns.entries()) {
    const result = await viewModel.handleCommand(playerContext(index % 2 === 0 ? 1 : 2, [String(column)]));
    resultText = result.text;
  }
  return resultText;
}

test('validates Connect 4 challenges and supports mentioning or replying to an opponent', async () => {
  const { viewModel } = createFixture();
  assert.match((await viewModel.handleCommand(playerContext(1, [], { isGroup: false }))).text, /hanya bisa dimainkan di chat grup/i);
  assert.match((await viewModel.handleCommand(playerContext(1))).text, /Tantang lawan/);
  assert.match((await viewModel.handleCommand(playerContext(1, [], {
    mentionedJids: [playerContext(1).senderId],
  }))).text, /tidak bisa menantang diri sendiri/i);

  const started = await viewModel.handleCommand(playerContext(1, [], {
    mentionedJids: [playerContext(2).senderId],
  }));
  assert.match(started.text, /Connect 4 dimulai/);
  assert.match(started.text, /1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣/);
  assert.deepEqual(started.mentions, [playerContext(1).senderId, playerContext(2).senderId]);
  assert.match((await viewModel.handleCommand(playerContext(3, [], {
    mentionedJids: [playerContext(2).senderId],
  }))).text, /sudah ada pertandingan/i);
  viewModel.dispose();

  const replyFixture = createFixture();
  const replyStart = await replyFixture.viewModel.handleCommand(playerContext(1, [], {
    quotedParticipant: playerContext(2).senderId,
  }));
  assert.match(replyStart.text, /Connect 4 dimulai/);
  replyFixture.viewModel.dispose();
});

test('drops tokens into columns and enforces the active player turn', async () => {
  const fixture = createFixture();
  const { viewModel } = fixture;
  await startGame(fixture);
  assert.equal(viewModel.hasActiveTurn(GROUP_JID, playerContext(1).senderId), true);
  assert.equal(viewModel.hasActiveTurn(GROUP_JID, playerContext(2).senderId), false);

  const notTurn = await viewModel.handleCommand(playerContext(2, ['1']));
  assert.match(notTurn.text, /Belum giliranmu/);
  const dropped = await viewModel.handleCommand(playerContext(1, ['1']));
  assert.match(dropped.text, /🔴⚪⚪⚪⚪⚪⚪/);
  assert.equal(viewModel.hasActiveTurn(GROUP_JID, playerContext(2).senderId), true);
  viewModel.dispose();
});

test('detects horizontal, vertical, and both diagonal wins', async () => {
  const winSequences = [
    { columns: [1, 1, 2, 2, 3, 3, 4], expected: /menang/ },
    { columns: [1, 2, 1, 2, 1, 2, 1], expected: /menang/ },
    {
      columns: [1, 2, 2, 3, 5, 3, 3, 4, 6, 4, 7, 4, 4],
      expected: /menang/,
    },
    {
      columns: [7, 6, 6, 5, 3, 5, 5, 4, 2, 4, 1, 4, 4],
      expected: /menang/,
    },
  ];

  for (const { columns, expected } of winSequences) {
    const fixture = createFixture();
    await startGame(fixture);
    assert.match(await play(fixture.viewModel, columns), expected);
    assert.equal(fixture.viewModel.hasActiveTurn(GROUP_JID, playerContext(1).senderId), false);
    fixture.viewModel.dispose();
  }
});

test('detects a full-board draw and supports resignation and cancellation', async () => {
  const drawSequence = [
    4, 4, 1, 3, 6, 5, 6, 7, 5, 3, 3, 4, 4, 6, 6, 3, 3, 5, 4, 4, 2,
    2, 3, 2, 6, 6, 1, 5, 1, 5, 5, 7, 7, 7, 7, 1, 2, 1, 7, 1, 2, 2,
  ];
  const drawFixture = createFixture();
  await startGame(drawFixture);
  assert.match(await play(drawFixture.viewModel, drawSequence), /berakhir seri/i);
  assert.equal(drawFixture.viewModel.hasActiveTurn(GROUP_JID, playerContext(1).senderId), false);
  drawFixture.viewModel.dispose();

  const surrenderFixture = createFixture();
  await startGame(surrenderFixture);
  assert.match((await surrenderFixture.viewModel.handleCommand(playerContext(1, ['menyerah']))).text, /menyerah.*menang/i);
  await startGame(surrenderFixture);
  assert.match((await surrenderFixture.viewModel.handleCommand(playerContext(2, ['batal']))).text, /pertandingan.*dibatalkan/i);
  surrenderFixture.viewModel.dispose();
});

test('handles full columns, non-player messages, turn timeout, and dispose cleanup', async () => {
  const fullColumn = createFixture();
  await startGame(fullColumn);
  await play(fullColumn.viewModel, [1, 1, 1, 1, 1, 1]);
  assert.match((await fullColumn.viewModel.handleCommand(playerContext(1, ['1']))).text, /kolom 1 sudah penuh/i);
  assert.match((await fullColumn.viewModel.handleCommand(playerContext(3, ['2']))).text, /bukan pemain/i);
  fullColumn.viewModel.dispose();

  const timeout = createFixture(500);
  await startGame(timeout);
  await timeout.fakeTimers.fire(500);
  assert.match(timeout.groupMessages[0]?.text || '', /waktu giliran.*habis/i);
  assert.equal(timeout.viewModel.hasActiveTurn(GROUP_JID, playerContext(2).senderId), false);

  const disposed = createFixture();
  await startGame(disposed);
  assert.equal(disposed.fakeTimers.timers.size, 1);
  disposed.viewModel.dispose();
  assert.equal(disposed.fakeTimers.timers.size, 0);
});

test('routes non-prefix column moves only to the active Connect 4 turn', async (t) => {
  const fixture = createFixture();
  const container = createBotContainer({ viewModels: { connect4VM: fixture.viewModel } });
  const { router } = container;
  t.after(() => container.dispose());
  await startGame(fixture);
  const move = await router.route({
    ...playerContext(1),
    command: '',
    args: [],
    rawText: '3',
    messageId: 'column-move',
  });
  assert.equal(move.handled, true);
  assert.match(move.menuText || '', /Bidak 🔴 jatuh di kolom 3/);
  const unrelated = await router.route({
    ...playerContext(3),
    command: '',
    args: [],
    rawText: '3',
    messageId: 'not-your-turn',
  });
  assert.equal(unrelated.handled, false);
  fixture.viewModel.dispose();
});
