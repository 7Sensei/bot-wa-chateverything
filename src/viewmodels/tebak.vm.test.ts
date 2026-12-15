import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { TebakItem } from '../models/tebak-manifest.js';
import { QuestionRepository } from '../models/question.repository.js';
import { TebakRepository } from '../models/tebak.repository.js';
import { TebakStore } from '../stores/tebak.store.js';
import { createBotContainer } from '../core/container.js';
import { TebakViewModel } from './tebak.vm.js';

const GROUP_A = 'group-a@g.us';
const GROUP_B = 'group-b@g.us';
const PLAYER = '6281111111111@s.whatsapp.net';

class MemoryTebakRepository extends TebakRepository {
  private readonly itemsByLevel = new Map<number, TebakItem[]>();
  readonly preloadedLevels: number[] = [];

  constructor(levels = [1, 2], countPerLevel = 20) {
    super({
      getPassword: () => 'test-password',
      urlTemplate: 'https://example.test/level/{level}/{file}.webp',
    });
    for (const level of levels) {
      this.itemsByLevel.set(level, Array.from({ length: countPerLevel }, (_, index) => {
        const answer = `jawaban ${level} ${index + 1}`;
        return {
          id: `${level}-${index + 1}`,
          level,
          file: String(index + 1),
          answer,
          spec: { accept: [answer] },
        };
      }));
    }
  }

  override isConfigured(): boolean {
    return true;
  }

  override async ensureLoaded(): Promise<void> {}

  override async preloadLevelImages(level: number): Promise<void> {
    this.preloadedLevels.push(level);
  }

  override getLevels(): number[] {
    return [...this.itemsByLevel.keys()];
  }

  override hasLevel(level: number): boolean {
    return this.itemsByLevel.has(level);
  }

  override getLevelCount(level: number): number {
    return this.itemsByLevel.get(level)?.length ?? 0;
  }

  override getItemsForLevel(level: number): TebakItem[] {
    return [...(this.itemsByLevel.get(level) ?? [])];
  }

  override async getImageBuffer(item: TebakItem): Promise<Buffer> {
    return Buffer.from(`image:${item.id}`);
  }
}

function createFixture(timeoutMs = 300_000) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'tebak-vm-'));
  const repository = new MemoryTebakRepository();
  const questionRepository = new QuestionRepository();
  const store = new TebakStore(path.join(directory, 'progress.json'));
  const sent: { chatJid: string; text: string; mentions?: string[] }[] = [];
  const sentImages: {
    chatJid: string;
    image: Buffer;
    caption: string;
    mentions?: string[];
  }[] = [];
  const viewModel = new TebakViewModel(
    repository,
    questionRepository,
    timeoutMs,
    undefined,
    store,
    async (chatJid, text, mentions) => {
      sent.push({ chatJid, text, mentions });
    },
    undefined,
    async (chatJid, image, caption, mentions) => {
      sentImages.push({ chatJid, image, caption, mentions });
    }
  );
  return {
    directory,
    repository,
    questionRepository,
    store,
    viewModel,
    sent,
    sentImages,
    cleanup() {
      viewModel.dispose();
      questionRepository.dispose();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}

const command = (
  viewModel: TebakViewModel,
  chatId: string,
  args: string[] = []
) => viewModel.handleCommand({ chatId, args, isGroup: true });

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

test('tebak defaults to five minutes and displays its group menu and progress', async (t) => {
  const fixture = createFixture();
  t.after(fixture.cleanup);
  assert.equal(fixture.viewModel.timeoutMs, 300_000);

  const result = await command(fixture.viewModel, GROUP_A);
  assert.match(result.text, /TEBAK GAMBAR/);
  assert.match(result.text, /Level 1 • Soal 1\/20/);
  assert.match(result.text, /5 menit/);
  for (const subcommand of ['mulai', 'level', 'skip', 'nyerah', 'reset', 'status', 'top']) {
    assert.match(result.text, new RegExp(`\\.tebak ${subcommand}`));
  }
});

test('tebak start sends the first image with its level, index, and five-minute deadline', async (t) => {
  const fixture = createFixture();
  t.after(fixture.cleanup);

  const result = await command(fixture.viewModel, GROUP_A, ['mulai']);
  assert.deepEqual(fixture.repository.preloadedLevels, [1]);
  assert.ok('image' in result);
  if ('image' in result) {
    assert.deepEqual(result.image, Buffer.from('image:1-1'));
    assert.match(result.caption, /Level 1 • Soal 1\/20/);
    assert.match(result.caption, /Waktu menjawab: 5 menit/);
  }
  const active = fixture.questionRepository.getActive(GROUP_A);
  assert.equal(active?.id, '1-1');
  assert.equal(active?.expiresAt, active?.startedAt + 300_000);
});

test('selecting a level preloads all its images before the first question is returned', async (t) => {
  const fixture = createFixture(60_000);
  t.after(fixture.cleanup);

  const result = await command(fixture.viewModel, GROUP_A, ['level', '1']);

  assert.deepEqual(fixture.repository.preloadedLevels, [1]);
  assert.ok('image' in result);
  if ('image' in result) {
    assert.deepEqual(result.image, Buffer.from('image:1-1'));
    assert.match(result.caption, /Soal 1\/20/);
  }
});

test('correct answers score the group player and advance through all twenty images', async (t) => {
  const fixture = createFixture(60_000);
  t.after(fixture.cleanup);

  await command(fixture.viewModel, GROUP_A, ['start']);
  for (let index = 1; index <= 20; index++) {
    const result = await fixture.viewModel.handleIncomingMessage({
      chatId: GROUP_A,
      senderJid: PLAYER,
      senderName: 'Pemain',
      text: `jawaban 1 ${index}`,
      isGroup: true,
    });
    assert.ok(result);
    assert.match(result.text, new RegExp(`Benar, @${PLAYER.split('@')[0]}`));
    if (index < 20) {
      const nextImage = fixture.sentImages[index - 1];
      assert.deepEqual(nextImage?.image, Buffer.from(`image:1-${index + 1}`));
      assert.match(nextImage?.caption || '', new RegExp(`Soal ${index + 1}/20`));
      assert.equal(nextImage?.chatJid, GROUP_A);
      assert.deepEqual(nextImage?.mentions, [PLAYER]);
      assert.ok(result.sentExternally);
      assert.equal(fixture.questionRepository.getActive(GROUP_A)?.id, `1-${index + 1}`);
    } else {
      assert.equal(fixture.sentImages.length, 19);
      assert.match(result.text, /Level 1 selesai/);
      assert.equal(fixture.questionRepository.getActive(GROUP_A), null);
    }
  }

  assert.deepEqual(fixture.store.getLevelProgress(GROUP_A, 1), {
    answeredIndices: Array.from({ length: 20 }, (_, index) => index + 1),
    skippedIndices: [],
    completed: true,
  });
  assert.deepEqual(fixture.store.getLeaderboard(GROUP_A), [{
    senderJid: PLAYER,
    name: 'Pemain',
    points: 20,
  }]);
});

test('timeout reveals the answer and closes the active tebak prompt', async (t) => {
  const fixture = createFixture(20);
  t.after(fixture.cleanup);

  await command(fixture.viewModel, GROUP_A, ['play']);
  const deadline = Date.now() + 1_000;
  while (fixture.sent.length === 0 && Date.now() < deadline) await wait(5);

  assert.equal(fixture.sent.length, 1);
  assert.equal(fixture.sent[0]?.chatJid, GROUP_A);
  assert.match(fixture.sent[0]?.text || '', /⏰ Waktu habis!/);
  assert.match(fixture.sent[0]?.text || '', /jawaban 1 1/);
  assert.equal(fixture.questionRepository.getActive(GROUP_A), null);
  assert.match((await command(fixture.viewModel, GROUP_A, ['status'])).text, /Belum aktif/);
});

test('levels, hints, skip limit, surrender, and both reset scopes work', async (t) => {
  const fixture = createFixture(60_000);
  t.after(fixture.cleanup);

  const levels = await command(fixture.viewModel, GROUP_A, ['level']);
  assert.match(levels.text, /Level 1 — 20 gambar/);
  assert.match(levels.text, /Level 2 — 20 gambar/);

  const selected = await command(fixture.viewModel, GROUP_A, ['level', '2']);
  assert.ok('image' in selected);
  if ('image' in selected) assert.match(selected.caption, /Level 2 • Soal 1\/20/);
  assert.equal(fixture.store.getProgress(GROUP_A).currentLevel, 2);

  const activeBeforeHint = fixture.questionRepository.getActive(GROUP_A);
  const hint = fixture.viewModel.hint({ chatId: GROUP_A, isGroup: true });
  assert.match(hint.text, /Petunjuk 1\/2/);
  assert.equal(
    fixture.questionRepository.getActive(GROUP_A)?.expiresAt,
    activeBeforeHint?.expiresAt
  );
  const hiddenAnswer = await command(fixture.viewModel, GROUP_A, ['hint']);
  assert.ok(hiddenAnswer.text);

  for (let index = 1; index <= 3; index++) {
    const skipped = await command(fixture.viewModel, GROUP_A, ['skip']);
    assert.ok('sentExternally' in skipped && skipped.sentExternally);
    assert.match(skipped.text, new RegExp(`Soal ${index}/20 dilewati`));
    const nextImage = fixture.sentImages[index - 1];
    assert.deepEqual(nextImage?.image, Buffer.from(`image:2-${index + 1}`));
    assert.match(nextImage?.caption || '', new RegExp(`Soal ${index + 1}/20`));
  }
  assert.deepEqual(fixture.store.getLevelProgress(GROUP_A, 2).skippedIndices, [1, 2, 3]);
  const skipLimit = await command(fixture.viewModel, GROUP_A, ['lewat']);
  assert.match(skipLimit.text, /jatah skip.*habis/i);
  assert.equal(fixture.questionRepository.getActive(GROUP_A)?.id, '2-4');

  for (const alias of ['nyerah', 'stop']) {
    const stopped = await command(fixture.viewModel, GROUP_A, [alias]);
    assert.match(stopped.text, /Jawaban yang benar/);
    assert.match(stopped.text, /jawaban 2 4/);
    if (alias === 'nyerah') await command(fixture.viewModel, GROUP_A, ['mulai']);
  }
  assert.equal(fixture.questionRepository.getActive(GROUP_A), null);

  await command(fixture.viewModel, GROUP_A, ['mulai']);
  await fixture.viewModel.handleIncomingMessage({
    chatId: GROUP_A,
    senderJid: PLAYER,
    senderName: 'Pemain',
    text: 'jawaban 2 4',
    isGroup: true,
  });
  assert.equal(fixture.store.getLeaderboard(GROUP_A)[0]?.points, 1);

  const resetLevel = await command(fixture.viewModel, GROUP_A, ['reset']);
  assert.match(resetLevel.text, /Level 2 grup ini sudah direset/);
  assert.equal(fixture.store.getLevelProgress(GROUP_A, 2).answeredIndices.length, 0);
  assert.equal(fixture.store.getLeaderboard(GROUP_A)[0]?.points, 1);

  const resetAll = await command(fixture.viewModel, GROUP_A, ['reset', 'all']);
  assert.match(resetAll.text, /Semua progres dan skor/);
  assert.equal(fixture.store.getProgress(GROUP_A).currentLevel, 1);
  assert.equal(fixture.store.getLeaderboard(GROUP_A).length, 0);
});

test('active questions and progress remain isolated between groups', async (t) => {
  const fixture = createFixture(60_000);
  t.after(fixture.cleanup);

  await command(fixture.viewModel, GROUP_A, ['mulai']);
  await command(fixture.viewModel, GROUP_B, ['mulai']);
  const answer = await fixture.viewModel.handleIncomingMessage({
    chatId: GROUP_A,
    senderJid: PLAYER,
    text: 'jawaban 1 1',
    isGroup: true,
  });

  assert.ok(answer?.sentExternally);
  assert.deepEqual(fixture.sentImages[0]?.image, Buffer.from('image:1-2'));
  assert.match(fixture.sentImages[0]?.caption || '', /Soal 2\/20/);
  assert.equal(fixture.questionRepository.getActive(GROUP_A)?.id, '1-2');
  assert.equal(fixture.questionRepository.getActive(GROUP_B)?.id, '1-1');
  assert.deepEqual(fixture.store.getLeaderboard(GROUP_A)[0]?.points, 1);
  assert.equal(fixture.store.getLeaderboard(GROUP_B).length, 0);
});

test('router avoids duplicate replies after tebak sends the winner text and next image', async (t) => {
  const fixture = createFixture(60_000);
  const container = createBotContainer({ viewModels: { tebakVM: fixture.viewModel } });
  const { router } = container;
  t.after(() => {
    container.dispose();
    fixture.cleanup();
  });

  await command(fixture.viewModel, GROUP_A, ['mulai']);
  const result = await router.route({
    chatId: GROUP_A,
    senderId: PLAYER,
    senderJid: PLAYER,
    messageId: 'answer-message',
    command: '',
    args: [],
    rawText: 'jawaban 1 1',
    isGroup: true,
  });

  assert.equal(result.handled, true);
  assert.equal(result.menuText, undefined);
  assert.match(fixture.sent[0]?.text || '', /Benar/);
  assert.deepEqual(fixture.sentImages[0]?.image, Buffer.from('image:1-2'));
});

test('private chats are rejected and dispose cancels timers for every group', async (t) => {
  const fixture = createFixture(30);
  t.after(fixture.cleanup);

  const privateResult = await fixture.viewModel.handleCommand({
    chatId: 'private@s.whatsapp.net',
    args: [],
    isGroup: false,
  });
  assert.match(privateResult.text, /hanya dapat dimainkan di dalam grup/);
  assert.match(
    fixture.viewModel.hint({ chatId: 'private@s.whatsapp.net', isGroup: false }).text,
    /hanya dapat dimainkan di dalam grup/
  );

  await command(fixture.viewModel, GROUP_A, ['mulai']);
  await command(fixture.viewModel, GROUP_B, ['mulai']);
  fixture.viewModel.dispose();
  await wait(50);
  assert.deepEqual(fixture.sent, []);
  assert.equal(fixture.questionRepository.getActive(GROUP_A), null);
  assert.equal(fixture.questionRepository.getActive(GROUP_B), null);
});
