import { logger as defaultLogger } from '../utils/logger.js';

export type SuitChoice = 'batu' | 'gunting' | 'kertas';

export interface SuitContext {
  chatId: string;
  command: string;
  args: readonly string[];
  senderId: string;
  senderJid?: string;
  participantJid?: string;
  dmJid?: string;
  senderName?: string;
  mentionedJids?: string[];
  quotedParticipant?: string;
  quotedSenderJid?: string;
  isGroup?: boolean;
}

export interface SuitResult {
  text: string;
  mentions?: string[];
  groupSent?: boolean;
}

interface SuitPlayer {
  userJid: string;
  dmJid?: string;
  displayName: string;
  choice?: SuitChoice;
}

interface SuitSession {
  groupJid: string;
  players: [SuitPlayer, SuitPlayer];
  phase: 'sending' | 'choosing';
  timer?: ReturnType<typeof setTimeout>;
}

type SendGroupMessage = (
  groupJid: string,
  text: string,
  mentions?: string[]
) => Promise<void>;
type SendDirectMessage = (userJid: string, text: string) => Promise<boolean>;
type SetTimeoutFunction = (
  callback: () => void,
  delayMs: number
) => ReturnType<typeof setTimeout>;
type ClearTimeoutFunction = (timer: ReturnType<typeof setTimeout>) => void;

const CHOICES: readonly SuitChoice[] = ['batu', 'gunting', 'kertas'];

function normalizeJid(jid: string): string {
  return jid.trim().toLowerCase();
}

function jidNumber(jid: string): string {
  return jid.split('@')[0]?.replace(/:\d+$/, '') || jid;
}

function isPhoneJid(jid: string | undefined): jid is string {
  return Boolean(jid && jid.endsWith('@s.whatsapp.net'));
}

export class SuitViewModel {
  private readonly sessions = new Map<string, SuitSession>();

  constructor(
    private readonly sendGroupMessage?: SendGroupMessage,
    private readonly sendDirectMessage?: SendDirectMessage,
    private readonly roundTimeoutMs = 45_000,
    private readonly setTimeoutFn: SetTimeoutFunction = setTimeout,
    private readonly clearTimeoutFn: ClearTimeoutFunction = clearTimeout
  ) {}

  hasPendingPlayer(userJid: string): boolean {
    return [...this.sessions.values()].some((session) =>
      session.phase === 'choosing' &&
      session.players.some((player) => this.matchesPlayer(player, [userJid]))
    );
  }

  async handleCommand(context: SuitContext): Promise<SuitResult> {
    if (!context.isGroup) {
      return { text: 'Tantangan Suit harus dibuat di chat grup.' };
    }
    if (context.args.length > 0) {
      return { text: 'Gunakan *.suit @tag* atau balas pesan lawan dengan *.suit*.' };
    }
    if (this.sessions.has(context.chatId)) {
      return { text: 'Sudah ada duel Suit aktif di grup ini.' };
    }

    const targetJid = context.mentionedJids?.[0] ||
      context.quotedParticipant ||
      context.quotedSenderJid;
    if (!targetJid) {
      return { text: 'Tantang lawan dengan *.suit @tag* atau balas pesan lawan dengan *.suit*.' };
    }

    const challenger = this.playerFromContext(context);
    const opponent = this.playerFromJid(
      targetJid,
      context.quotedSenderJid,
      undefined
    );
    if (this.samePlayer(challenger, opponent)) {
      return { text: 'Kamu tidak bisa menantang diri sendiri.' };
    }
    if (!challenger.dmJid || !opponent.dmJid) {
      return { text: 'Duel dibatalkan: JID chat pribadi pemain tidak tersedia.' };
    }
    if (this.isPlayerInAnotherSession(challenger) || this.isPlayerInAnotherSession(opponent)) {
      return { text: 'Duel dibatalkan: salah satu pemain masih memiliki pilihan Suit yang tertunda.' };
    }

    const session: SuitSession = {
      groupJid: context.chatId,
      players: [challenger, opponent],
      phase: 'sending',
    };
    this.sessions.set(context.chatId, session);
    const prompt = '✊ *Duel Suit!*\nPilih secara rahasia dengan membalas *batu*, *gunting*, atau *kertas*. Jangan kirim pilihan ke grup.';
    const delivered = await Promise.all([
      this.sendPrivate(session.players[0], prompt),
      this.sendPrivate(session.players[1], prompt),
    ]);
    if (this.sessions.get(context.chatId) !== session) {
      return { text: 'Duel Suit sudah berakhir.' };
    }
    if (delivered.some((success) => !success)) {
      this.closeSession(session);
      return {
        text: `❌ Duel Suit dibatalkan karena DM ke ${delivered[0] ? this.mention(opponent) : this.mention(challenger)} gagal dikirim.`,
        mentions: session.players.map(({ userJid }) => userJid),
      };
    }

    session.phase = 'choosing';
    this.scheduleTimeout(session);
    return {
      text:
        `✊ *Duel Suit dimulai!*\n${this.mention(challenger)} vs ${this.mention(opponent)}.\n` +
        `Kedua pemain sudah menerima instruksi rahasia lewat DM. Pilihan tidak akan ditampilkan sebelum keduanya menjawab.`,
      mentions: session.players.map(({ userJid }) => userJid),
    };
  }

  async handlePrivateMessage(context: SuitContext): Promise<SuitResult | null> {
    if (context.isGroup) return null;
    const choiceText = context.command.trim().toLocaleLowerCase('id-ID');
    if (!CHOICES.includes(choiceText as SuitChoice)) return null;
    const playerJids = this.contextJids(context);
    const session = [...this.sessions.values()].find((candidate) =>
      candidate.phase === 'choosing' &&
      candidate.players.some((player) => this.matchesPlayer(player, playerJids))
    );
    if (!session) return null;

    const player = session.players.find((candidate) => this.matchesPlayer(candidate, playerJids));
    if (!player) return null;
    if (player.choice) {
      return { text: 'Pilihanmu sudah tercatat. Tunggu lawan menyelesaikan gilirannya.' };
    }
    player.choice = choiceText as SuitChoice;
    if (!session.players.every(({ choice }) => choice)) {
      return { text: '✅ Pilihanmu sudah dicatat secara rahasia. Tunggu pilihan lawan.' };
    }

    const result = this.finishRound(session);
    await this.sendGroupMessage?.(session.groupJid, result.text, result.mentions);
    return { text: '✅ Kedua pilihan sudah masuk. Hasil duel diumumkan di grup.', groupSent: true };
  }

  dispose(): void {
    for (const session of this.sessions.values()) this.clearTimer(session);
    this.sessions.clear();
  }

  private finishRound(session: SuitSession): SuitResult {
    const [first, second] = session.players;
    const firstChoice = first.choice!;
    const secondChoice = second.choice!;
    const winner = this.winnerIndex(firstChoice, secondChoice);
    const outcome = winner === undefined
      ? '🤝 *Duel Suit berakhir seri!*'
      : `🏆 *${this.mention(session.players[winner])} menang! 🎉*`;
    const result: SuitResult = {
      text:
        `✊ *Hasil Duel Suit*\n` +
        `• ${this.mention(first)} memilih *${firstChoice}*\n` +
        `• ${this.mention(second)} memilih *${secondChoice}*\n\n${outcome}`,
      mentions: session.players.map(({ userJid }) => userJid),
    };
    this.closeSession(session);
    return result;
  }

  private winnerIndex(first: SuitChoice, second: SuitChoice): 0 | 1 | undefined {
    if (first === second) return undefined;
    const firstWins =
      (first === 'batu' && second === 'gunting') ||
      (first === 'gunting' && second === 'kertas') ||
      (first === 'kertas' && second === 'batu');
    return firstWins ? 0 : 1;
  }

  private scheduleTimeout(session: SuitSession): void {
    let timer: ReturnType<typeof setTimeout>;
    timer = this.setTimeoutFn(() => {
      if (session.timer !== timer || this.sessions.get(session.groupJid) !== session) return;
      session.timer = undefined;
      const [first, second] = session.players;
      const winner = first.choice ? first : second.choice ? second : undefined;
      const result: SuitResult = {
        text: winner
          ? `⏰ Waktu habis. ${this.mention(winner)} menang karena lawannya belum memilih.`
          : '⏰ Waktu habis tanpa pilihan. Duel Suit dibatalkan tanpa pemenang.',
        mentions: session.players.map(({ userJid }) => userJid),
      };
      this.closeSession(session);
      void this.sendGroupMessage?.(session.groupJid, result.text, result.mentions).catch((error: unknown) => {
        defaultLogger.error({ err: error, groupJid: session.groupJid }, 'Gagal mengirim hasil timeout Suit');
      });
    }, Math.max(0, this.roundTimeoutMs));
    session.timer = timer;
  }

  private async sendPrivate(player: SuitPlayer, text: string): Promise<boolean> {
    if (!player.dmJid || !this.sendDirectMessage) return false;
    try {
      return await this.sendDirectMessage(player.dmJid, text);
    } catch (error) {
      defaultLogger.warn({ err: error, userJid: player.dmJid }, 'Pengiriman DM Suit gagal');
      return false;
    }
  }

  private playerFromContext(context: SuitContext): SuitPlayer {
    const userJid = context.participantJid || context.senderJid || context.senderId;
    const dmJid = isPhoneJid(context.dmJid)
      ? context.dmJid
      : isPhoneJid(userJid)
        ? userJid
        : undefined;
    return {
      userJid,
      ...(dmJid ? { dmJid } : {}),
      displayName: context.senderName?.trim() || jidNumber(userJid),
    };
  }

  private playerFromJid(userJid: string, alternateJid?: string, displayName?: string): SuitPlayer {
    const dmJid = isPhoneJid(userJid)
      ? userJid
      : isPhoneJid(alternateJid)
        ? alternateJid
        : undefined;
    return {
      userJid,
      ...(dmJid ? { dmJid } : {}),
      displayName: displayName?.trim() || jidNumber(userJid),
    };
  }

  private contextJids(context: SuitContext): string[] {
    return [
      context.participantJid,
      context.senderJid,
      context.senderId,
      context.dmJid,
    ].filter((jid): jid is string => Boolean(jid));
  }

  private matchesPlayer(player: SuitPlayer, candidates: readonly string[]): boolean {
    const candidateSet = new Set(candidates.map(normalizeJid));
    return candidateSet.has(normalizeJid(player.userJid)) ||
      Boolean(player.dmJid && candidateSet.has(normalizeJid(player.dmJid)));
  }

  private samePlayer(left: SuitPlayer, right: SuitPlayer): boolean {
    return this.matchesPlayer(left, [right.userJid, right.dmJid || '']) ||
      this.matchesPlayer(right, [left.userJid, left.dmJid || '']);
  }

  private isPlayerInAnotherSession(player: SuitPlayer): boolean {
    return [...this.sessions.values()].some((session) =>
      session.players.some((candidate) =>
        this.matchesPlayer(candidate, [player.userJid, player.dmJid || ''])
      )
    );
  }

  private mention(player: SuitPlayer): string {
    return `@${jidNumber(player.userJid)}`;
  }

  private clearTimer(session: SuitSession): void {
    if (session.timer) this.clearTimeoutFn(session.timer);
    session.timer = undefined;
  }

  private closeSession(session: SuitSession): void {
    this.clearTimer(session);
    if (this.sessions.get(session.groupJid) === session) {
      this.sessions.delete(session.groupJid);
    }
  }
}

export const suitViewModel = new SuitViewModel();
