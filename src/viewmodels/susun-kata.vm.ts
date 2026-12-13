import { logger as defaultLogger } from '../utils/logger.js';

export interface SusunKataContext {
  chatId: string;
  command: string;
  args: readonly string[];
  senderId: string;
  senderJid?: string;
  senderName?: string;
  quotedText?: string;
  isGroup?: boolean;
}

export interface SusunKataResult {
  text: string;
  mentions?: string[];
}

export interface SusunKataWord {
  word: string;
  category: string;
}

interface SusunKataSession {
  groupJid: string;
  word: SusunKataWord;
  timer?: ReturnType<typeof setTimeout>;
}

type SendGroupMessage = (
  groupJid: string,
  text: string,
  mentions?: string[]
) => Promise<void>;
type SetTimeoutFunction = (
  callback: () => void,
  delayMs: number
) => ReturnType<typeof setTimeout>;
type ClearTimeoutFunction = (timer: ReturnType<typeof setTimeout>) => void;

export const SUSUN_KATA_WORDS: readonly SusunKataWord[] = [
  { word: 'anggur', category: 'Buah & Makanan' },
  { word: 'durian', category: 'Buah & Makanan' },
  { word: 'pisang', category: 'Buah & Makanan' },
  { word: 'pepaya', category: 'Buah & Makanan' },
  { word: 'mangga', category: 'Buah & Makanan' },
  { word: 'rambutan', category: 'Buah & Makanan' },
  { word: 'salak', category: 'Buah & Makanan' },
  { word: 'semangka', category: 'Buah & Makanan' },
  { word: 'kelapa', category: 'Buah & Makanan' },
  { word: 'alpukat', category: 'Buah & Makanan' },
  { word: 'martabak', category: 'Buah & Makanan' },
  { word: 'rendang', category: 'Buah & Makanan' },
  { word: 'ketupat', category: 'Buah & Makanan' },
  { word: 'kerupuk', category: 'Buah & Makanan' },
  { word: 'kucing', category: 'Hewan' },
  { word: 'kelinci', category: 'Hewan' },
  { word: 'merpati', category: 'Hewan' },
  { word: 'kambing', category: 'Hewan' },
  { word: 'harimau', category: 'Hewan' },
  { word: 'belalang', category: 'Hewan' },
  { word: 'serigala', category: 'Hewan' },
  { word: 'landak', category: 'Hewan' },
  { word: 'tupai', category: 'Hewan' },
  { word: 'capung', category: 'Hewan' },
  { word: 'payung', category: 'Benda Sehari-hari' },
  { word: 'sepatu', category: 'Benda Sehari-hari' },
  { word: 'jendela', category: 'Benda Sehari-hari' },
  { word: 'lemari', category: 'Benda Sehari-hari' },
  { word: 'kompor', category: 'Benda Sehari-hari' },
  { word: 'bantal', category: 'Benda Sehari-hari' },
  { word: 'cermin', category: 'Benda Sehari-hari' },
  { word: 'piring', category: 'Benda Sehari-hari' },
  { word: 'sendok', category: 'Benda Sehari-hari' },
  { word: 'garpu', category: 'Benda Sehari-hari' },
  { word: 'televisi', category: 'Benda Sehari-hari' },
  { word: 'kalender', category: 'Benda Sehari-hari' },
  { word: 'jakarta', category: 'Kota & Tempat' },
  { word: 'bandung', category: 'Kota & Tempat' },
  { word: 'surabaya', category: 'Kota & Tempat' },
  { word: 'yogyakarta', category: 'Kota & Tempat' },
  { word: 'malang', category: 'Kota & Tempat' },
  { word: 'medan', category: 'Kota & Tempat' },
  { word: 'museum', category: 'Kota & Tempat' },
  { word: 'terminal', category: 'Kota & Tempat' },
  { word: 'bandara', category: 'Kota & Tempat' },
  { word: 'sekolah', category: 'Kota & Tempat' },
  { word: 'dokter', category: 'Profesi' },
  { word: 'nelayan', category: 'Profesi' },
  { word: 'petani', category: 'Profesi' },
  { word: 'penjahit', category: 'Profesi' },
  { word: 'penyanyi', category: 'Profesi' },
  { word: 'polisi', category: 'Profesi' },
  { word: 'pemadam', category: 'Profesi' },
  { word: 'pelukis', category: 'Profesi' },
  { word: 'montir', category: 'Profesi' },
  { word: 'komputer', category: 'Teknologi' },
  { word: 'internet', category: 'Teknologi' },
  { word: 'aplikasi', category: 'Teknologi' },
  { word: 'robotik', category: 'Teknologi' },
  { word: 'laptop', category: 'Teknologi' },
  { word: 'monitor', category: 'Teknologi' },
  { word: 'jaringan', category: 'Teknologi' },
  { word: 'printer', category: 'Teknologi' },
  { word: 'telepon', category: 'Teknologi' },
  { word: 'keyboard', category: 'Teknologi' },
] as const;

function randomUnit(randomFn: () => number): number {
  const value = randomFn();
  if (!Number.isFinite(value)) throw new Error('Sumber angka acak tidak valid.');
  return Math.min(0.9999999999999999, Math.max(0, value));
}

function chooseWord(randomFn: () => number): SusunKataWord {
  return SUSUN_KATA_WORDS[
    Math.floor(randomUnit(randomFn) * SUSUN_KATA_WORDS.length)
  ]!;
}

function shuffleWord(word: string, randomFn: () => number): string {
  const letters = [...word];
  for (let index = letters.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(randomUnit(randomFn) * (index + 1));
    [letters[index], letters[swapIndex]] = [letters[swapIndex]!, letters[index]!];
  }
  let shuffled = letters.join('');
  if (shuffled === word) {
    shuffled = `${word.slice(1)}${word[0]}`;
  }
  return shuffled;
}

function senderMention(context: SusunKataContext): string | undefined {
  const jid = context.senderJid || context.senderId;
  return jid.includes('@') ? jid : undefined;
}

function jidToNumber(jid: string): string {
  return jid.split('@')[0]?.replace(/:\d+$/, '') || jid;
}

export class SusunKataViewModel {
  private readonly sessions = new Map<string, SusunKataSession>();

  constructor(
    private readonly randomFn: () => number = Math.random,
    private readonly sendGroupMessage?: SendGroupMessage,
    private readonly roundDurationMs = 60_000,
    private readonly setTimeoutFn: SetTimeoutFunction = setTimeout,
    private readonly clearTimeoutFn: ClearTimeoutFunction = clearTimeout
  ) {}

  hasActiveRound(groupJid: string): boolean {
    return this.sessions.has(groupJid);
  }

  handleCommand(context: SusunKataContext): SusunKataResult {
    if (!context.isGroup) return { text: 'Susun Kata hanya bisa dimainkan di chat grup.' };

    const action = context.args[0]?.trim().toLowerCase();
    const session = this.sessions.get(context.chatId);
    if (session) {
      if (action === 'nyerah') return this.surrender(session);
      if (context.args.length > 0) {
        return this.answer(session, context, context.args.join(' '));
      }
      return { text: 'Masih ada ronde Susun Kata aktif di grup ini.' };
    }
    if (context.args.length > 0) {
      return { text: 'Belum ada ronde aktif. Mulai dengan *.susunkata*.' };
    }
    return this.startRound(context);
  }

  handleNonPrefixAnswer(
    context: SusunKataContext,
    answer: string
  ): SusunKataResult | null {
    if (!context.isGroup) return null;
    const session = this.sessions.get(context.chatId);
    if (!session) return null;
    return this.answer(session, context, answer);
  }

  dispose(): void {
    for (const session of this.sessions.values()) {
      if (session.timer) this.clearTimeoutFn(session.timer);
    }
    this.sessions.clear();
  }

  private startRound(context: SusunKataContext): SusunKataResult {
    const existing = this.sessions.get(context.chatId);
    if (existing) return { text: 'Masih ada ronde Susun Kata aktif di grup ini.' };

    const word = chooseWord(this.randomFn);
    const scrambled = shuffleWord(word.word, this.randomFn);
    const session: SusunKataSession = {
      groupJid: context.chatId,
      word,
    };
    session.timer = this.setTimeoutFn(() => {
      if (this.sessions.get(session.groupJid) !== session) return;
      this.sessions.delete(session.groupJid);
      const message =
        `⏰ Waktu Susun Kata habis!\n` +
        `Kata yang benar: *${session.word.word}* (${session.word.category}).`;
      void this.sendGroupMessage?.(session.groupJid, message).catch((error: unknown) => {
        defaultLogger.error(
          { err: error, groupJid: session.groupJid },
          'Gagal mengirim hasil waktu habis Susun Kata'
        );
      });
    }, Math.max(0, this.roundDurationMs));
    this.sessions.set(context.chatId, session);

    return {
      text:
        `🔤 *Susun Kata — ${word.category}*\n\n` +
        `Tebak kata ini: *${scrambled.toUpperCase()}*\n` +
        `Jawab dengan reply atau ketik langsung di grup, atau gunakan *.susunkata <jawaban>*.\n` +
        `Waktu: *${Math.ceil(this.roundDurationMs / 1000)} detik*.\n` +
        `Ketik *.susunkata nyerah* untuk menyerah.`,
    };
  }

  private answer(
    session: SusunKataSession,
    context: SusunKataContext,
    rawAnswer: string
  ): SusunKataResult {
    if (this.sessions.get(session.groupJid) !== session) {
      return { text: 'Ronde Susun Kata ini sudah berakhir.' };
    }
    const answer = rawAnswer.trim().toLocaleLowerCase('id-ID');
    if (answer !== session.word.word) {
      return { text: 'Belum tepat! Coba susun lagi hurufnya.' };
    }

    this.endRound(session);
    const jid = senderMention(context);
    const display = jid
      ? `@${jidToNumber(jid)}`
      : context.senderName?.trim() || context.senderId;
    return {
      text: `🎉 Benar! ${display} menjadi yang tercepat!\nKata: *${session.word.word}* (${session.word.category}).`,
      ...(jid ? { mentions: [jid] } : {}),
    };
  }

  private surrender(session: SusunKataSession): SusunKataResult {
    this.endRound(session);
    return {
      text:
        `🏳️ Ronde Susun Kata berakhir.\n` +
        `Jawabannya: *${session.word.word}* (${session.word.category}).`,
    };
  }

  private endRound(session: SusunKataSession): void {
    if (session.timer) this.clearTimeoutFn(session.timer);
    if (this.sessions.get(session.groupJid) === session) {
      this.sessions.delete(session.groupJid);
    }
  }
}
