import { config } from '../config/index.js';
import { isCorrect, isNearMatch, parseConfirm, wordCount } from '../models/answer-matcher.js';
import { buildHint } from '../models/hint.js';
import { QuestionRepository } from '../models/question.repository.js';
import type { TebakItem } from '../models/tebak-manifest.js';
import { TebakRepository } from '../models/tebak.repository.js';
import { logger as defaultLogger } from '../utils/logger.js';

export type TebakAskResult =
  | { image: Buffer; caption: string }
  | { text: string };

export interface TebakIncomingResult {
  text: string;
  mentions?: string[];
}

const MAX_WRONG_ANSWERS_PER_USER = 3;

export class TebakViewModel {
  constructor(
    private readonly tebakRepo: TebakRepository = new TebakRepository(),
    private readonly questionRepo: QuestionRepository = new QuestionRepository(),
    private readonly answerWindowMs: number = config.tebakAnswerWindowSec * 1000,
    private readonly log = defaultLogger
  ) {}

  /**
   * Menangani perintah .tebak [level] atau .tebak list
   */
  async ask(params: { chatId: string; levelArg?: string }): Promise<TebakAskResult | null> {
    const { chatId, levelArg } = params;
    const activePrompt = this.questionRepo.getActive(chatId);
    if (activePrompt) {
      return {
        text: activePrompt.kind === 'trivia'
          ? 'Trivia sedang berjalan di chat ini. Selesaikan atau ketik .trivia stop terlebih dahulu.'
          : 'Tebak gambar masih berjalan di chat ini.',
      };
    }

    if (!this.tebakRepo.isConfigured()) {
      return { text: 'Fitur tebak gambar belum dikonfigurasi.' };
    }

    if (this.tebakRepo.isOnCooldown(chatId)) {
      return null;
    }

    try {
      await this.tebakRepo.ensureLoaded();
    } catch (err) {
      this.log.error({ err }, 'Vault soal tebak gambar gagal dimuat');
      return { text: 'Soal belum bisa dimuat, coba lagi nanti.' };
    }

    const levels = this.tebakRepo.getLevels();
    const rangeText = this.tebakRepo.getLevelRangeText();
    const arg = levelArg?.trim();

    if (arg && arg.toLowerCase() === 'list') {
      return {
        text: `🖼️ Level tersedia: ${rangeText} (${this.tebakRepo.getTotalItems()} soal)`,
      };
    }

    let targetLevel: number;
    if (!arg) {
      targetLevel = levels[0]!;
    } else if (/^\d+$/.test(arg)) {
      targetLevel = Number(arg);
      if (!this.tebakRepo.hasLevel(targetLevel)) {
        return {
          text: `Level ${targetLevel} tidak ada. Level tersedia: ${rangeText}.`,
        };
      }
    } else {
      return { text: 'Pemakaian: .tebak [level] atau .tebak list' };
    }

    this.tebakRepo.markAsked(chatId);

    // Maksimal 3 percobaan unduh gambar dari soal level yang sama
    const maxAttempts = 3;
    let chosen: TebakItem | null = null;
    let imageBuffer: Buffer | null = null;
    let anyReshuffled = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const drawn = this.tebakRepo.drawFromLevel(chatId, targetLevel);
      if (!drawn) break;
      if (drawn.reshuffled) anyReshuffled = true;

      try {
        imageBuffer = await this.tebakRepo.getImageBuffer(drawn.item);
        chosen = drawn.item;
        break;
      } catch (err) {
        this.log.warn(
          { err, level: drawn.item.level, itemId: drawn.item.id, attempt },
          'Gagal mengunduh gambar tebak gambar, mencoba soal lain'
        );
      }
    }

    if (!chosen || !imageBuffer) {
      return { text: 'Gambar belum bisa dimuat, coba lagi nanti.' };
    }

    const activeAfterLoad = this.questionRepo.getActive(chatId);
    if (activeAfterLoad) {
      return {
        text: activeAfterLoad.kind === 'trivia'
          ? 'Trivia sedang berjalan di chat ini. Selesaikan atau ketik .trivia stop terlebih dahulu.'
          : 'Tebak gambar masih berjalan di chat ini.',
      };
    }

    this.questionRepo.startActive(chatId, {
      kind: 'tebak',
      id: chosen.id,
      answer: chosen.answer,
      spec: chosen.spec,
      windowMs: this.answerWindowMs,
    });

    const header = `🖼️ Tebak gambar - Level ${chosen.level}${chosen.category ? ` (${chosen.category})` : ''}`;
    const reshuffleLine = anyReshuffled
      ? `\n🔁 Semua soal level ${chosen.level} sudah keluar, diacak ulang.`
      : '';
    const caption =
      `${header}${reshuffleLine}\n\n` +
      `Jawab langsung di chat.\n` +
      `Ketik .petunjuk untuk petunjuk atau .jawab untuk menyerah.`;

    return { image: imageBuffer, caption };
  }

  /**
   * Memberikan petunjuk bertingkat (1/2 lalu 2/2) untuk tebak gambar yang aktif
   */
  hint(params: { chatId: string }): { text: string } {
    const active = this.questionRepo.getActive(params.chatId);
    if (!active || active.kind !== 'tebak') {
      return { text: 'Belum ada tebak gambar aktif. Ketik .tebak dulu.' };
    }

    const hintLevel = this.questionRepo.incrementHint(params.chatId);
    if (!hintLevel) {
      return { text: 'Petunjuk sudah habis. Ketik .jawab untuk menyerah.' };
    }

    return {
      text: `💡 Petunjuk ${hintLevel}/2:\n${buildHint(active.answer, hintLevel)}`,
    };
  }

  requestGiveUp(params: { chatId: string; senderJid: string }): { text: string } {
    const active = this.questionRepo.getActive(params.chatId);
    if (!active || active.kind !== 'tebak') {
      return { text: 'Belum ada tebak gambar aktif. Ketik .tebak dulu.' };
    }
    this.questionRepo.setPendingGiveUp(params.chatId, params.senderJid);
    return {
      text: '🏳️ Yakin mau menyerah?\n\nKetik y untuk menyerah dan lihat jawaban.\nKetik n atau t untuk lanjut menjawab.\n(berlaku 30 detik)',
    };
  }

  handleIncomingMessage(params: {
    chatId: string;
    senderJid: string;
    text: string;
  }): TebakIncomingResult | null {
    const { chatId, senderJid, text } = params;
    const active = this.questionRepo.getActive(chatId);
    if (!active || active.kind !== 'tebak') return null;

    const pending = this.questionRepo.getPendingGiveUp(chatId);
    if (pending?.senderJid === senderJid) {
      const confirmation = parseConfirm(text);
      if (confirmation === 'yes') {
        const closed = this.questionRepo.close(chatId);
        return { text: `💡 Jawabannya: ${closed?.answer ?? active.answer}` };
      }
      if (confirmation === 'no') {
        this.questionRepo.clearPendingGiveUp(chatId);
        return { text: '👍 Oke, silakan lanjut menjawab.' };
      }
      this.questionRepo.clearPendingGiveUp(chatId);
    }

    const maxWords = Math.max(8, wordCount(active.answer) + 4);
    const words = wordCount(text);
    if (words === 0 || words > maxWords) return null;

    if (isCorrect(text, active.spec) || isNearMatch(text, active.spec)) {
      this.questionRepo.close(chatId);
      const numberPart = senderJid.split('@')[0] || senderJid;
      return {
        text: `✅ Benar, @${numberPart}! Jawabannya: ${active.answer}`,
        mentions: [senderJid],
      };
    }

    if (this.questionRepo.getWrongCount(chatId, senderJid) >= MAX_WRONG_ANSWERS_PER_USER) {
      return null;
    }
    this.questionRepo.recordWrong(chatId, senderJid);
    return { text: '❌ Jawabanmu salah, coba lagi!' };
  }
}
