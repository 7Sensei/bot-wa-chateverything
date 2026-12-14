import { TRIVIA_ACCEPT } from '../data/trivia-accept.js';
import type { TriviaQuestion } from '../data/trivia-questions.js';
import { isCorrect } from '../models/answer-matcher.js';
import type { AnswerSpec } from '../models/answer-matcher.js';
import { QuestionRepository } from '../models/question.repository.js';
import { logger as defaultLogger } from '../utils/logger.js';

export interface TriviaResult {
  text: string;
  mentions?: string[];
}

interface ActiveTriviaSession {
  question: TriviaQuestion;
  answerSpec: AnswerSpec;
  canonicalAnswer: string;
  expiresAt: number;
  timer: ReturnType<typeof setTimeout> | null;
}

export class TriviaViewModel {
  private readonly activeSessions = new Map<string, ActiveTriviaSession>();
  private readonly sendMessage: (
    chatJid: string,
    text: string,
    mentions?: string[]
  ) => Promise<void>;

  constructor(
    private readonly questionRepository: QuestionRepository = new QuestionRepository(),
    sendMessage?: (
      chatJid: string,
      text: string,
      mentions?: string[]
    ) => Promise<void>,
    readonly timeoutMs = 180_000,
    private readonly nowFn: () => number = Date.now,
    private readonly log = defaultLogger
  ) {
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new Error('Batas waktu trivia harus berupa angka positif.');
    }
    this.sendMessage = sendMessage ?? (async () => undefined);
  }

  async handleCommand(params: {
    chatId: string;
    args: string[];
  }): Promise<TriviaResult> {
    const { chatId, args } = params;
    const action = args[0]?.toLowerCase();
    if (action === 'stop' || action === 'nyerah') return this.stop(chatId);
    if (args.length > 0) {
      return { text: 'Gunakan .trivia, .trivia stop, atau .trivia nyerah.' };
    }

    const currentSession = this.activeSessions.get(chatId);
    if (currentSession) {
      const now = this.nowFn();
      if (currentSession.expiresAt > now) {
        return {
          text: `🧠 Sesi trivia masih berjalan:\n\n${currentSession.question.text}\n\n⏱️ Sisa waktu: ${this.formatDuration(currentSession.expiresAt - now)}`,
        };
      }
      await this.expireSession(chatId, currentSession);
    }

    const activePrompt = this.questionRepository.getActive(chatId);
    if (activePrompt) {
      return {
        text: activePrompt.kind === 'trivia'
          ? 'Sesi trivia masih berjalan di chat ini.'
          : 'Tebak gambar masih berjalan. Selesaikan atau tutup sesi itu terlebih dahulu.',
      };
    }

    const question = this.questionRepository.drawQuestion(chatId);
    if (!question) return { text: 'Soal trivia belum tersedia.' };

    const answerSpec = TRIVIA_ACCEPT[question.id] ?? { accept: [question.answer] };
    const expiresAt = this.nowFn() + this.timeoutMs;
    this.questionRepository.startActive(chatId, {
      kind: 'trivia',
      id: question.id,
      answer: question.answer,
      spec: answerSpec,
      windowMs: this.timeoutMs,
    });

    const session: ActiveTriviaSession = {
      question,
      answerSpec,
      canonicalAnswer: question.answer,
      expiresAt,
      timer: null,
    };
    this.activeSessions.set(chatId, session);
    session.timer = setTimeout(() => {
      void this.expireSession(chatId, session).catch((error: unknown) => {
        this.log.error({ err: error, chatId }, 'Gagal menutup sesi trivia yang kedaluwarsa');
      });
    }, this.timeoutMs);

    return {
      text: `🧠 Trivia (${question.category}):\n\n${question.text}\n\n⏱️ Waktu menjawab: ${this.formatDuration(this.timeoutMs)}\nKetik .trivia stop atau .trivia nyerah untuk menyerah.`,
    };
  }

  handleIncomingMessage(params: {
    chatId: string;
    senderJid: string;
    text: string;
  }): TriviaResult | null {
    const { chatId, senderJid, text } = params;
    const session = this.activeSessions.get(chatId);
    if (!session) return null;
    if (session.expiresAt <= this.nowFn()) {
      void this.expireSession(chatId, session).catch((error: unknown) => {
        this.log.error({ err: error, chatId }, 'Gagal menutup sesi trivia yang kedaluwarsa');
      });
      return null;
    }

    const activePrompt = this.questionRepository.getActive(chatId);
    if (
      !activePrompt ||
      activePrompt.kind !== 'trivia' ||
      activePrompt.id !== session.question.id
    ) {
      return null;
    }
    if (!isCorrect(text, session.answerSpec)) return null;

    this.closeSession(chatId, session);
    const numberPart = senderJid.split('@')[0] || senderJid;
    return {
      text: `✅ Benar, @${numberPart}! Jawabannya: ${session.canonicalAnswer}`,
      mentions: [senderJid],
    };
  }

  dispose(): void {
    for (const [chatId, session] of this.activeSessions) {
      this.closeSession(chatId, session);
    }
    this.activeSessions.clear();
  }

  private stop(chatId: string): TriviaResult {
    const session = this.activeSessions.get(chatId);
    if (!session) return { text: 'Belum ada sesi trivia aktif.' };

    this.closeSession(chatId, session);
    return {
      text: `🏳️ Sesi trivia dihentikan.\n💡 Jawaban yang benar: ${session.canonicalAnswer}`,
    };
  }

  private closeSession(chatId: string, session: ActiveTriviaSession): void {
    if (session.timer) clearTimeout(session.timer);
    session.timer = null;
    if (this.activeSessions.get(chatId) === session) {
      this.activeSessions.delete(chatId);
    }
    const activePrompt = this.questionRepository.getActive(chatId);
    if (
      activePrompt?.kind === 'trivia' &&
      activePrompt.id === session.question.id
    ) {
      this.questionRepository.close(chatId);
    }
  }

  private async expireSession(
    chatId: string,
    session: ActiveTriviaSession
  ): Promise<void> {
    if (this.activeSessions.get(chatId) !== session) return;
    this.closeSession(chatId, session);
    await this.sendMessage(
      chatId,
      `⏰ Waktu habis! Jawaban yang benar: ${session.canonicalAnswer}`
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
