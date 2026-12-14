import { config } from '../config/index.js';
import {
  isCorrect,
  isNearMatch,
  parseConfirm,
  wordCount,
} from '../models/answer-matcher.js';
import { buildHint } from '../models/hint.js';
import { QuestionRepository } from '../models/question.repository.js';
import type { TebakItem } from '../models/tebak-manifest.js';
import { TebakRepository } from '../models/tebak.repository.js';
import {
  TEBAK_ITEMS_PER_LEVEL,
  TEBAK_MAX_SKIPS_PER_LEVEL,
  TebakStore,
} from '../stores/tebak.store.js';
import { logger as defaultLogger } from '../utils/logger.js';

export type TebakAskResult =
  | { image: Buffer; caption: string; text: string }
  | { text: string; sentExternally?: boolean };

export interface TebakIncomingResult {
  text: string;
  mentions?: string[];
  image?: Buffer;
  sentExternally?: boolean;
}

interface ActiveTebakSession {
  item: TebakItem;
  level: number;
  index: number;
  expiresAt: number;
  timer: ReturnType<typeof setTimeout> | null;
}

type SendMessage = (
  chatJid: string,
  text: string,
  mentions?: string[]
) => Promise<void>;

type SendImage = (
  chatJid: string,
  image: Buffer,
  caption: string,
  mentions?: string[]
) => Promise<void>;

const MAX_WRONG_ANSWERS_PER_USER = 3;

export class TebakViewModel {
  private readonly activeSessions = new Map<string, ActiveTebakSession>();
  private readonly loadingChats = new Set<string>();
  private readonly sendMessage: SendMessage;
  private readonly hasSendMessage: boolean;

  constructor(
    private readonly tebakRepository: TebakRepository = new TebakRepository(),
    private readonly questionRepository: QuestionRepository = new QuestionRepository(),
    readonly timeoutMs: number = config.tebakAnswerWindowSec * 1000,
    private readonly log = defaultLogger,
    private readonly tebakStore: TebakStore = new TebakStore(),
    sendMessage?: SendMessage,
    private readonly nowFn: () => number = Date.now,
    private readonly sendImage?: SendImage
  ) {
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new Error('Batas waktu tebak gambar harus berupa angka positif.');
    }
    this.hasSendMessage = sendMessage !== undefined;
    this.sendMessage = sendMessage ?? (async () => undefined);
  }

  async handleCommand(params: {
    chatId: string;
    args: string[];
    isGroup?: boolean;
    senderJid?: string;
    senderName?: string;
  }): Promise<TebakAskResult> {
    const { chatId, args } = params;
    if (!params.isGroup) {
      return { text: 'Tebak gambar hanya dapat dimainkan di dalam grup.' };
    }

    const action = args[0]?.toLowerCase();
    if (!action) return { text: this.renderMainMenu(chatId) };

    if (['mulai', 'start', 'play'].includes(action)) {
      return this.startCurrentLevel(chatId);
    }
    if (action === 'level') {
      if (args.length === 1) return this.listLevels(chatId);
      if (args.length !== 2 || !/^\d+$/.test(args[1]!)) {
        return { text: 'Gunakan .tebak level atau .tebak level <nomor>.' };
      }
      const level = Number(args[1]);
      return this.selectLevel(chatId, level);
    }
    if (action === 'hint') return this.hint({ chatId, isGroup: true });
    if (action === 'skip' || action === 'lewat') return this.skip(chatId);
    if (action === 'stop' || action === 'nyerah') return this.stop(chatId);
    if (action === 'reset') return this.reset(chatId, args[1]);
    if (action === 'status') return { text: this.renderStatus(chatId) };
    if (action === 'top') return { text: this.renderLeaderboard(chatId) };
    if (/^\d+$/.test(action) && args.length === 1) {
      return this.selectLevel(chatId, Number(action));
    }

    return {
      text: 'Gunakan .tebak untuk melihat menu, atau .tebak mulai untuk melanjutkan permainan.',
    };
  }

  async ask(params: {
    chatId: string;
    levelArg?: string;
    isGroup?: boolean;
  }): Promise<TebakAskResult> {
    const levelArg = params.levelArg?.trim();
    const args = levelArg ? levelArg.split(/\s+/) : [];
    if (args[0]?.toLowerCase() === 'list') args.splice(0, 1, 'level');
    else if (args.length === 1 && /^\d+$/.test(args[0]!)) {
      args.unshift('level');
    }
    return this.handleCommand({
      chatId: params.chatId,
      args,
      isGroup: params.isGroup,
    });
  }

  hint(params: { chatId: string; isGroup?: boolean }): { text: string } {
    if (!params.isGroup) {
      return { text: 'Tebak gambar hanya dapat dimainkan di dalam grup.' };
    }
    const session = this.activeSessions.get(params.chatId);
    const active = this.questionRepository.getActive(params.chatId);
    if (!session || !active || active.kind !== 'tebak' || active.id !== session.item.id) {
      return { text: 'Belum ada tebak gambar aktif. Ketik .tebak mulai untuk bermain.' };
    }

    const hintLevel = this.questionRepository.incrementHint(params.chatId);
    if (!hintLevel) return { text: 'Petunjuk sudah habis untuk soal ini.' };
    return {
      text: `💡 Petunjuk ${hintLevel}/2:\n${buildHint(session.item.answer, hintLevel)}`,
    };
  }

  requestGiveUp(params: {
    chatId: string;
    senderJid: string;
    isGroup?: boolean;
  }): { text: string } {
    if (!params.isGroup) {
      return { text: 'Tebak gambar hanya dapat dimainkan di dalam grup.' };
    }
    const session = this.activeSessions.get(params.chatId);
    if (!session) return { text: 'Belum ada tebak gambar aktif. Ketik .tebak mulai.' };
    this.questionRepository.setPendingGiveUp(params.chatId, params.senderJid);
    return {
      text: '🏳️ Yakin mau menyerah?\n\nKetik y untuk melihat jawaban.\nKetik n atau t untuk lanjut menjawab.\n(berlaku 30 detik)',
    };
  }

  async handleIncomingMessage(params: {
    chatId: string;
    senderJid: string;
    senderName?: string;
    text: string;
    isGroup?: boolean;
  }): Promise<TebakIncomingResult | null> {
    const { chatId, senderJid, text } = params;
    if (!params.isGroup) return null;
    const session = this.activeSessions.get(chatId);
    if (!session) return null;
    if (session.expiresAt <= this.nowFn()) {
      this.expireSessionSafely(chatId, session);
      return null;
    }

    const active = this.questionRepository.getActive(chatId);
    if (!active || active.kind !== 'tebak' || active.id !== session.item.id) return null;

    const pending = this.questionRepository.getPendingGiveUp(chatId);
    if (pending?.senderJid === senderJid) {
      const confirmation = parseConfirm(text);
      if (confirmation === 'yes') {
        this.closeSession(chatId, session);
        return { text: `💡 Jawabannya: ${session.item.answer}` };
      }
      if (confirmation === 'no') {
        this.questionRepository.clearPendingGiveUp(chatId);
        return { text: '👍 Oke, silakan lanjut menjawab.' };
      }
      this.questionRepository.clearPendingGiveUp(chatId);
    }

    const maxWords = Math.max(8, wordCount(session.item.answer) + 4);
    const words = wordCount(text);
    if (words === 0 || words > maxWords) return null;

    if (isCorrect(text, session.item.spec) || isNearMatch(text, session.item.spec)) {
      this.closeSession(chatId, session);
      this.tebakStore.markAnswered(chatId, session.level, session.index);
      this.tebakStore.addScore(
        chatId,
        senderJid,
        params.senderName || senderJid.split('@')[0] || senderJid
      );
      const numberPart = senderJid.split('@')[0] || senderJid;
      const winnerText = `✅ Benar, @${numberPart}! Jawabannya: ${session.item.answer}`;
      const nextResult = await this.startNextQuestion(chatId, session.level);
      const mentions = [senderJid];
      if ('image' in nextResult) {
        if (this.sendImage && this.hasSendMessage) {
          await this.sendMessage(chatId, winnerText, mentions);
          await this.sendImage(chatId, nextResult.image, nextResult.caption, mentions);
          return { text: winnerText, mentions, sentExternally: true };
        }
        return {
          text: `${winnerText}\n\n${nextResult.caption}`,
          image: nextResult.image,
          mentions,
        };
      }
      return { text: `${winnerText}\n\n${nextResult.text}`, mentions };
    }

    if (this.questionRepository.getWrongCount(chatId, senderJid) >= MAX_WRONG_ANSWERS_PER_USER) {
      return null;
    }
    this.questionRepository.recordWrong(chatId, senderJid);
    return { text: '❌ Jawabanmu salah, coba lagi!' };
  }

  dispose(): void {
    for (const [chatId, session] of this.activeSessions) {
      this.closeSession(chatId, session);
    }
    this.activeSessions.clear();
    this.loadingChats.clear();
  }

  private renderMainMenu(chatId: string): string {
    const progress = this.tebakStore.getProgress(chatId);
    const session = this.activeSessions.get(chatId);
    const status = this.tebakStore.getLevelProgress(chatId, progress.currentLevel);
    const questionNumber = session?.index ??
      this.getNextProgressIndex(status);
    return [
      '🖼️ *TEBAK GAMBAR*',
      '',
      `📍 Progres grup: *Level ${progress.currentLevel} • Soal ${questionNumber}/${TEBAK_ITEMS_PER_LEVEL}*`,
      `⏱️ Batas waktu menjawab: *${this.formatDuration(this.timeoutMs)}*`,
      '',
      '• `.tebak mulai` — Lanjut bermain dari soal terakhir',
      '• `.tebak level` — Lihat daftar level (20 gambar per level)',
      '• `.tebak level <nomor>` — Pindah ke level tertentu',
      '• `.petunjuk` / `.tebak hint` — Lihat petunjuk kata',
      '• `.tebak skip` — Lewati soal (maksimal 3x per level)',
      '• `.tebak nyerah` / `.tebak stop` — Hentikan dan lihat jawaban',
      '• `.tebak reset` / `.tebak reset all` — Reset progres grup',
      '• `.tebak status` / `.tebak top` — Cek progres dan klasemen',
    ].join('\n');
  }

  private renderStatus(chatId: string): string {
    const progress = this.tebakStore.getProgress(chatId);
    const levelStatus = this.tebakStore.getLevelProgress(chatId, progress.currentLevel);
    const session = this.activeSessions.get(chatId);
    const questionNumber = session?.index ?? this.getNextProgressIndex(levelStatus);
    return [
      `📊 *Progres Tebak Gambar Grup*`,
      `Level: *${progress.currentLevel}*`,
      `Soal: *${questionNumber}/${TEBAK_ITEMS_PER_LEVEL}*`,
      `✅ Terjawab: ${levelStatus.answeredIndices.length}`,
      `⏭️ Dilewati: ${levelStatus.skippedIndices.length}/${TEBAK_MAX_SKIPS_PER_LEVEL}`,
      `Status: ${levelStatus.completed ? 'Selesai' : session ? 'Sedang berjalan' : 'Belum aktif'}`,
    ].join('\n');
  }

  private renderLeaderboard(chatId: string): string {
    const leaders = this.tebakStore.getLeaderboard(chatId);
    if (leaders.length === 0) return '🏆 Belum ada skor Tebak Gambar di grup ini.';
    return [
      '🏆 *Klasemen Tebak Gambar Grup*',
      ...leaders.map((score, index) =>
        `${index + 1}. ${score.name} — ${score.points} poin`
      ),
    ].join('\n');
  }

  private async listLevels(chatId: string): Promise<TebakAskResult> {
    const loadError = await this.loadRepository();
    if (loadError) return { text: loadError };
    const progress = this.tebakStore.getProgress(chatId);
    const lines = this.tebakRepository.getLevels().map((level) => {
      const levelStatus = this.tebakStore.getLevelProgress(chatId, level);
      const activeSession = this.activeSessions.get(chatId);
      const status = levelStatus.completed
        ? '✅ Selesai'
        : (activeSession?.level === level || progress.currentLevel === level)
          ? `▶️ Aktif (${activeSession?.level === level ? activeSession.index : this.getNextProgressIndex(levelStatus)}/${TEBAK_ITEMS_PER_LEVEL})`
          : '🔓 Tersedia';
      return `• Level ${level} — ${this.tebakRepository.getLevelCount(level)} gambar — ${status}`;
    });
    return {
      text: `🖼️ *Daftar Level Tebak Gambar* (${TEBAK_ITEMS_PER_LEVEL} gambar per level)\n\n${lines.join('\n')}`,
    };
  }

  private async selectLevel(chatId: string, level: number): Promise<TebakAskResult> {
    const loadError = await this.loadRepository();
    if (loadError) return { text: loadError };
    if (!this.tebakRepository.hasLevel(level)) {
      return {
        text: `Level ${level} tidak tersedia. Pilih level dari perintah .tebak level.`,
      };
    }
    const activeResult = this.getActiveSessionMessage(chatId);
    if (activeResult) return activeResult;
    this.tebakStore.setCurrentLevel(chatId, level);
    await this.tebakRepository.preloadLevelImages(level);
    return this.startNextQuestion(chatId, level);
  }

  private async startCurrentLevel(chatId: string): Promise<TebakAskResult> {
    const activeResult = this.getActiveSessionMessage(chatId);
    if (activeResult) return activeResult;
    const loadError = await this.loadRepository();
    if (loadError) return { text: loadError };
    const level = this.tebakStore.getProgress(chatId).currentLevel;
    if (!this.tebakRepository.hasLevel(level)) {
      return {
        text: `Level ${level} belum tersedia. Ketik .tebak level untuk melihat pilihan.`,
      };
    }
    await this.tebakRepository.preloadLevelImages(level);
    return this.startNextQuestion(chatId, level);
  }

  private async skip(chatId: string): Promise<TebakAskResult> {
    const session = this.activeSessions.get(chatId);
    if (!session) return { text: 'Belum ada soal Tebak Gambar aktif untuk dilewati.' };
    const levelProgress = this.tebakStore.getLevelProgress(chatId, session.level);
    if (levelProgress.skippedIndices.length >= TEBAK_MAX_SKIPS_PER_LEVEL) {
      return {
        text: `Jatah skip level ${session.level} sudah habis (maksimal ${TEBAK_MAX_SKIPS_PER_LEVEL} kali).`,
      };
    }

    this.closeSession(chatId, session);
    this.tebakStore.markSkipped(chatId, session.level, session.index);
    const nextResult = await this.startNextQuestion(chatId, session.level);
    const skippedText = `⏭️ Soal ${session.index}/${TEBAK_ITEMS_PER_LEVEL} dilewati. Jawaban: *${session.item.answer}*`;
    if ('image' in nextResult) {
      if (this.sendImage && this.hasSendMessage) {
        await this.sendMessage(chatId, skippedText);
        await this.sendImage(chatId, nextResult.image, nextResult.caption);
        return { text: skippedText, sentExternally: true };
      }
      const caption = `${skippedText}\n\n${nextResult.caption}`;
      return { image: nextResult.image, caption, text: caption };
    }
    return { text: `${skippedText}\n\n${nextResult.text}` };
  }

  private reset(chatId: string, scope?: string): TebakAskResult {
    if (scope !== undefined && scope.toLowerCase() !== 'all') {
      return { text: 'Gunakan .tebak reset atau .tebak reset all.' };
    }
    const session = this.activeSessions.get(chatId);
    if (session) this.closeSession(chatId, session);
    if (scope?.toLowerCase() === 'all') {
      this.tebakStore.resetAll(chatId);
      return { text: '♻️ Semua progres dan skor Tebak Gambar grup ini sudah direset.' };
    }
    const level = this.tebakStore.getProgress(chatId).currentLevel;
    this.tebakStore.resetLevel(chatId, level);
    return { text: `♻️ Progres Level ${level} grup ini sudah direset.` };
  }

  private stop(chatId: string): TebakAskResult {
    const session = this.activeSessions.get(chatId);
    if (!session) return { text: 'Belum ada soal Tebak Gambar aktif.' };
    this.closeSession(chatId, session);
    return {
      text: `🏳️ Permainan dihentikan.\n💡 Jawaban yang benar: *${session.item.answer}*`,
    };
  }

  private async startNextQuestion(
    chatId: string,
    level: number
  ): Promise<TebakAskResult> {
    if (this.loadingChats.has(chatId)) {
      return { text: 'Soal berikutnya sedang disiapkan. Coba lagi sebentar.' };
    }
    this.loadingChats.add(chatId);
    try {
      const items = this.tebakRepository
        .getItemsForLevel(level)
        .slice(0, TEBAK_ITEMS_PER_LEVEL);
      if (items.length === 0) {
        return { text: `Belum ada gambar untuk Level ${level}.` };
      }
      const progress = this.tebakStore.getLevelProgress(chatId, level);
      const consumed = new Set([
        ...progress.answeredIndices,
        ...progress.skippedIndices,
      ]);
      const index = items.findIndex((_, itemIndex) => !consumed.has(itemIndex + 1)) + 1;
      if (index === 0) {
        this.tebakStore.setLevelCompleted(chatId, level);
        return { text: this.renderLevelComplete(chatId, level, progress) };
      }
      const item = items[index - 1]!;
      let image: Buffer;
      try {
        image = await this.tebakRepository.getImageBuffer(item);
      } catch (error) {
        this.log.warn(
          { err: error, level, itemId: item.id },
          'Gagal memuat gambar tebak gambar'
        );
        return { text: 'Gambar soal belum bisa dimuat. Coba .tebak mulai lagi.' };
      }

      const activePrompt = this.questionRepository.getActive(chatId);
      if (activePrompt) {
        return {
          text: activePrompt.kind === 'trivia'
            ? 'Trivia sedang berjalan di grup ini. Selesaikan dulu sebelum bermain Tebak Gambar.'
            : 'Sudah ada soal Tebak Gambar yang sedang berjalan di grup ini.',
        };
      }
      if (this.activeSessions.has(chatId)) {
        return { text: 'Soal Tebak Gambar sudah aktif di grup ini.' };
      }

      this.tebakStore.setCurrentLevel(chatId, level);
      this.questionRepository.startActive(chatId, {
        kind: 'tebak',
        id: item.id,
        answer: item.answer,
        spec: item.spec,
        windowMs: this.timeoutMs,
      });
      const session: ActiveTebakSession = {
        item,
        level,
        index,
        expiresAt: this.nowFn() + this.timeoutMs,
        timer: null,
      };
      this.activeSessions.set(chatId, session);
      session.timer = setTimeout(() => {
        this.expireSessionSafely(chatId, session);
      }, this.timeoutMs);
      const caption = this.formatQuestionCaption(item, level, index);
      return { image, caption, text: caption };
    } finally {
      this.loadingChats.delete(chatId);
    }
  }

  private async loadRepository(): Promise<string | null> {
    if (!this.tebakRepository.isConfigured()) {
      return 'Fitur tebak gambar belum dikonfigurasi.';
    }
    try {
      await this.tebakRepository.ensureLoaded();
      return null;
    } catch (error) {
      this.log.error({ err: error }, 'Vault soal tebak gambar gagal dimuat');
      return 'Soal belum bisa dimuat. Periksa konfigurasi vault dan coba lagi nanti.';
    }
  }

  private getActiveSessionMessage(chatId: string): TebakAskResult | null {
    const session = this.activeSessions.get(chatId);
    if (session) {
      if (session.expiresAt <= this.nowFn()) {
        this.expireSessionSafely(chatId, session);
      } else {
        return {
          text: `🖼️ Soal sedang berjalan:\nLevel ${session.level} • Soal ${session.index}/${TEBAK_ITEMS_PER_LEVEL}\n⏱️ Sisa waktu: ${this.formatDuration(session.expiresAt - this.nowFn())}`,
        };
      }
    }
    const active = this.questionRepository.getActive(chatId);
    if (!active) return null;
    return {
      text: active.kind === 'trivia'
        ? 'Trivia sedang berjalan di grup ini. Selesaikan dulu sebelum bermain Tebak Gambar.'
        : 'Soal Tebak Gambar sedang disiapkan atau berjalan di grup ini.',
    };
  }

  private closeSession(chatId: string, session: ActiveTebakSession): void {
    if (session.timer) clearTimeout(session.timer);
    session.timer = null;
    if (this.activeSessions.get(chatId) === session) {
      this.activeSessions.delete(chatId);
    }
    const active = this.questionRepository.getActive(chatId);
    if (active?.kind === 'tebak' && active.id === session.item.id) {
      this.questionRepository.close(chatId);
    }
  }

  private async expireSession(
    chatId: string,
    session: ActiveTebakSession
  ): Promise<void> {
    if (this.activeSessions.get(chatId) !== session) return;
    this.closeSession(chatId, session);
    await this.sendMessage(
      chatId,
      `⏰ Waktu habis! Jawaban yang benar: *${session.item.answer}*`
    );
  }

  private expireSessionSafely(chatId: string, session: ActiveTebakSession): void {
    void this.expireSession(chatId, session).catch((error: unknown) => {
      this.log.error(
        { err: error, chatId, level: session.level, itemId: session.item.id },
        'Gagal mengirim jawaban soal Tebak Gambar yang kedaluwarsa'
      );
    });
  }

  private renderLevelComplete(
    chatId: string,
    level: number,
    progress: { answeredIndices: number[]; skippedIndices: number[] }
  ): string {
    const scoreCount = this.tebakStore.getLeaderboard(chatId).reduce(
      (total, score) => total + score.points,
      0
    );
    return [
      `🎉 *Level ${level} selesai!*`,
      `✅ Terjawab: ${progress.answeredIndices.length}/${TEBAK_ITEMS_PER_LEVEL}`,
      `⏭️ Dilewati: ${progress.skippedIndices.length}`,
      `🏆 Total poin grup: ${scoreCount}`,
      '',
      `Ketik .tebak level ${level + 1} untuk lanjut ke level berikutnya.`,
    ].join('\n');
  }

  private formatQuestionCaption(item: TebakItem, level: number, index: number): string {
    return [
      `🖼️ *Tebak Gambar — Level ${level} • Soal ${index}/${TEBAK_ITEMS_PER_LEVEL}*`,
      item.category ? `Kategori: ${item.category}` : '',
      `⏱️ Waktu menjawab: ${this.formatDuration(this.timeoutMs)}`,
      'Jawab langsung di grup. Ketik .petunjuk untuk petunjuk, .tebak skip untuk melewati, atau .tebak nyerah untuk menyerah.',
    ].filter(Boolean).join('\n');
  }

  private getNextProgressIndex(progress: {
    answeredIndices: number[];
    skippedIndices: number[];
    completed: boolean;
  }): number {
    if (progress.completed) return TEBAK_ITEMS_PER_LEVEL;
    return Math.min(
      TEBAK_ITEMS_PER_LEVEL,
      progress.answeredIndices.length + progress.skippedIndices.length + 1
    );
  }

  private formatDuration(durationMs: number): string {
    const totalSeconds = Math.max(1, Math.ceil(durationMs / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    if (minutes > 0 && seconds > 0) return `${minutes} menit ${seconds} detik`;
    if (minutes > 0) return `${minutes} menit`;
    return `${seconds} detik`;
  }
}
