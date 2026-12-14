import assert from 'node:assert/strict';
import test from 'node:test';
import { QuestionRepository } from '../models/question.repository.js';
import { TRIVIA_ACCEPT } from '../data/trivia-accept.js';
import { TRIVIA_QUESTIONS } from '../data/trivia-questions.js';
import { TriviaViewModel } from './trivia.vm.js';

const question = TRIVIA_QUESTIONS[0]!;
const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

test('trivia defaults to three minutes and shows the question deadline', async () => {
  const repository = new QuestionRepository([question]);
  const viewModel = new TriviaViewModel(repository);
  try {
    assert.equal(viewModel.timeoutMs, 180_000);
    const result = await viewModel.handleCommand({
      chatId: 'default-trivia@s.whatsapp.net',
      args: [],
    });

    assert.ok(result.text.includes(question.text));
    assert.match(result.text, /Waktu menjawab: 3 menit/);
    const active = repository.getActive('default-trivia@s.whatsapp.net');
    assert.equal(active?.answer, question.answer);
    assert.deepEqual(active?.spec.accept, TRIVIA_ACCEPT[question.id]?.accept ?? [question.answer]);
  } finally {
    viewModel.dispose();
    repository.dispose();
  }
});

test('a second trivia command reports the active question and remaining time', async () => {
  const repository = new QuestionRepository([question]);
  const viewModel = new TriviaViewModel(repository, undefined, 60_000);
  try {
    const first = await viewModel.handleCommand({ chatId: 'active-chat', args: [] });
    const second = await viewModel.handleCommand({ chatId: 'active-chat', args: [] });

    assert.ok(first.text.includes(question.text));
    assert.match(second.text, /Sesi trivia masih berjalan/);
    assert.match(second.text, /Sisa waktu:/);
    assert.equal(repository.getActive('active-chat')?.answer, question.answer);
  } finally {
    viewModel.dispose();
    repository.dispose();
  }
});

test('a correct answer closes trivia, returns a winner mention, and cancels its timer', async () => {
  const repository = new QuestionRepository([question]);
  const sentMessages: string[] = [];
  const viewModel = new TriviaViewModel(
    repository,
    async (_chat, text) => { sentMessages.push(text); },
    30
  );
  try {
    await viewModel.handleCommand({ chatId: 'answer-chat', args: [] });
    const result = viewModel.handleIncomingMessage({
      chatId: 'answer-chat',
      senderJid: '6281234567890@s.whatsapp.net',
      text: 'Canberra',
    });

    assert.match(result?.text ?? '', /Benar, @6281234567890/);
    assert.ok(result?.text?.includes(question.answer));
    assert.deepEqual(result?.mentions, ['6281234567890@s.whatsapp.net']);
    assert.equal(repository.getActive('answer-chat'), null);
    await wait(50);
    assert.deepEqual(sentMessages, []);
  } finally {
    viewModel.dispose();
    repository.dispose();
  }
});

test('trivia timeout reveals the canonical answer and closes the session', async () => {
  const repository = new QuestionRepository([question]);
  let resolveSent!: (message: { chatId: string; text: string }) => void;
  const sent = new Promise<{ chatId: string; text: string }>((resolve) => {
    resolveSent = resolve;
  });
  const viewModel = new TriviaViewModel(
    repository,
    async (chatId, text) => resolveSent({ chatId, text }),
    20
  );
  try {
    await viewModel.handleCommand({ chatId: 'timeout-chat', args: [] });
    const message = await sent;

    assert.equal(message.chatId, 'timeout-chat');
    assert.match(message.text, /Waktu habis/);
    assert.ok(message.text.includes(question.answer));
    assert.equal(repository.getActive('timeout-chat'), null);
    assert.equal(viewModel.handleIncomingMessage({
      chatId: 'timeout-chat',
      senderJid: 'user@s.whatsapp.net',
      text: question.answer,
    }), null);
  } finally {
    viewModel.dispose();
    repository.dispose();
  }
});

test('trivia stop and nyerah reveal the answer and cancel their timers', async () => {
  const repository = new QuestionRepository([question]);
  const sentMessages: string[] = [];
  const viewModel = new TriviaViewModel(
    repository,
    async (_chat, text) => { sentMessages.push(text); },
    30
  );
  try {
    for (const [chatId, action] of [
      ['stop-chat', 'stop'],
      ['give-up-chat', 'nyerah'],
    ]) {
      await viewModel.handleCommand({ chatId, args: [] });
      const result = await viewModel.handleCommand({ chatId, args: [action] });
      assert.match(result.text, /Sesi trivia dihentikan/);
      assert.ok(result.text.includes(question.answer));
      assert.equal(repository.getActive(chatId), null);
    }

    await wait(50);
    assert.deepEqual(sentMessages, []);
  } finally {
    viewModel.dispose();
    repository.dispose();
  }
});

test('dispose clears every active trivia timer and prompt', async () => {
  const repository = new QuestionRepository([question]);
  const sentMessages: string[] = [];
  const viewModel = new TriviaViewModel(
    repository,
    async (_chat, text) => { sentMessages.push(text); },
    25
  );

  await viewModel.handleCommand({ chatId: 'dispose-one', args: [] });
  await viewModel.handleCommand({ chatId: 'dispose-two', args: [] });
  viewModel.dispose();
  await wait(50);

  assert.equal(repository.getActive('dispose-one'), null);
  assert.equal(repository.getActive('dispose-two'), null);
  assert.deepEqual(sentMessages, []);
  repository.dispose();
});

test('trivia does not replace an active tebak image prompt', async () => {
  const repository = new QuestionRepository([question]);
  repository.startActive('tebak-chat', {
    kind: 'tebak',
    id: 'existing',
    answer: 'jawaban gambar',
    spec: { accept: ['jawaban gambar'] },
    windowMs: 60_000,
  });
  const viewModel = new TriviaViewModel(repository);

  const result = await viewModel.handleCommand({ chatId: 'tebak-chat', args: [] });

  assert.match(result.text, /Tebak gambar masih berjalan/);
  assert.equal(repository.getActive('tebak-chat')?.kind, 'tebak');
  viewModel.dispose();
  repository.dispose();
});
