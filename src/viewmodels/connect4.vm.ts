import { logger as defaultLogger } from '../utils/logger.js';

type Cell = 0 | 1 | 2;

export interface Connect4Context {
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

export interface Connect4Result {
  text: string;
  mentions?: string[];
}

interface Connect4Player {
  userJid: string;
  dmJid?: string;
  displayName: string;
}

interface Connect4Session {
  groupJid: string;
  players: [Connect4Player, Connect4Player];
  board: Cell[][];
  currentTurn: 0 | 1;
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

const ROWS = 6;
const COLUMNS = 7;
const EMPTY_BOARD = (): Cell[][] =>
  Array.from({ length: ROWS }, () => Array<Cell>(COLUMNS).fill(0));
const BOARD_HEADER = '1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣';
const CELL_EMOJI: Record<Cell, string> = { 0: '⚪', 1: '🔴', 2: '🟡' };

function normalizeJid(jid: string): string {
  return jid.trim().toLowerCase();
}

function jidNumber(jid: string): string {
  return jid.split('@')[0]?.replace(/:\d+$/, '') || jid;
}

function isPhoneJid(jid: string | undefined): jid is string {
  return Boolean(jid && jid.endsWith('@s.whatsapp.net'));
}

export class Connect4ViewModel {
  private readonly sessions = new Map<string, Connect4Session>();

  constructor(
    private readonly sendGroupMessage?: SendGroupMessage,
    private readonly turnTimeoutMs = 60_000,
    private readonly setTimeoutFn: SetTimeoutFunction = setTimeout,
    private readonly clearTimeoutFn: ClearTimeoutFunction = clearTimeout
  ) {}

  hasActiveTurn(groupJid: string, senderJid: string): boolean {
    const session = this.sessions.get(groupJid);
    if (!session) return false;
    return this.matchesPlayer(session.players[session.currentTurn], [senderJid]);
  }

  async handleCommand(context: Connect4Context): Promise<Connect4Result> {
    if (!context.isGroup) {
      return { text: 'Connect 4 hanya bisa dimainkan di chat grup.' };
    }

    const session = this.sessions.get(context.chatId);
    const action = context.args[0]?.trim().toLowerCase();
    if (action === 'menyerah') return this.surrender(session, context);
    if (action === 'batal') return this.cancel(session, context);
    if (action && /^[1-7]$/.test(action)) {
      return this.drop(session, context, Number(action) - 1);
    }
    if (action) {
      return { text: 'Gunakan *.c4 @tag*, *.c4 <1-7>*, *.c4 menyerah*, atau *.c4 batal*.' };
    }
    return this.startChallenge(context);
  }

  dispose(): void {
    for (const session of this.sessions.values()) this.clearTimer(session);
    this.sessions.clear();
  }

  private startChallenge(context: Connect4Context): Connect4Result {
    if (this.sessions.has(context.chatId)) {
      return { text: 'Sudah ada pertandingan Connect 4 aktif di grup ini.' };
    }

    const targetJid = context.mentionedJids?.[0] ||
      context.quotedParticipant ||
      context.quotedSenderJid;
    if (!targetJid) {
      return { text: 'Tantang lawan dengan *.c4 @tag* atau balas pesan lawan dengan *.c4*.' };
    }

    const challenger = this.playerFromContext(context);
    const opponent = this.playerFromJid(targetJid);
    if (this.samePlayer(challenger, opponent)) {
      return { text: 'Kamu tidak bisa menantang diri sendiri.' };
    }

    const session: Connect4Session = {
      groupJid: context.chatId,
      players: [challenger, opponent],
      board: EMPTY_BOARD(),
      currentTurn: 0,
    };
    this.sessions.set(context.chatId, session);
    this.scheduleTurn(session);
    return {
      text:
        `🔴 *Connect 4 dimulai!*\n` +
        `${this.mention(challenger)} menantang ${this.mention(opponent)}.\n` +
        `Pemain 🔴 mulai lebih dulu. Jatuhkan bidak dengan angka kolom 1–7 ` +
        `atau *.c4 <1-7>*.\n\n${this.renderBoard(session)}`,
      mentions: [challenger.userJid, opponent.userJid],
    };
  }

  private drop(
    session: Connect4Session | undefined,
    context: Connect4Context,
    column: number
  ): Connect4Result {
    if (!session) return { text: 'Belum ada pertandingan Connect 4 aktif di grup ini.' };
    const playerIndex = this.playerIndex(session, this.contextJids(context));
    if (playerIndex === undefined) {
      return { text: 'Kamu bukan pemain dalam pertandingan Connect 4 ini.' };
    }
    if (playerIndex !== session.currentTurn) {
      return { text: `Belum giliranmu. Giliran ${this.mention(session.players[session.currentTurn])}.` };
    }

    const row = this.findOpenRow(session.board, column);
    if (row === -1) return { text: `Kolom ${column + 1} sudah penuh. Pilih kolom lain.` };

    session.board[row]![column] = (playerIndex + 1) as Cell;
    this.clearTimer(session);
    const board = this.renderBoard(session);
    if (this.isWinningMove(session.board, row, column, (playerIndex + 1) as Cell)) {
      const winner = session.players[playerIndex];
      this.closeSession(session);
      return {
        text: `🏆 *Connect 4 — ${this.mention(winner)} menang!*\n\n${board}`,
        mentions: session.players.map(({ userJid }) => userJid),
      };
    }
    if (session.board.every((boardRow) => boardRow.every((cell) => cell !== 0))) {
      this.closeSession(session);
      return {
        text: `🤝 *Connect 4 berakhir seri!*\n\n${board}`,
        mentions: session.players.map(({ userJid }) => userJid),
      };
    }

    session.currentTurn = playerIndex === 0 ? 1 : 0;
    this.scheduleTurn(session);
    return {
      text:
        `${board}\n\n` +
        `Bidak ${playerIndex === 0 ? '🔴' : '🟡'} jatuh di kolom ${column + 1}. ` +
        `Giliran ${this.mention(session.players[session.currentTurn])}.`,
      mentions: [session.players[session.currentTurn].userJid],
    };
  }

  private surrender(
    session: Connect4Session | undefined,
    context: Connect4Context
  ): Connect4Result {
    if (!session) return { text: 'Belum ada pertandingan Connect 4 aktif di grup ini.' };
    const playerIndex = this.playerIndex(session, this.contextJids(context));
    if (playerIndex === undefined) {
      return { text: 'Hanya pemain Connect 4 yang dapat menyerah atau membatalkan pertandingan.' };
    }
    const winner = session.players[playerIndex === 0 ? 1 : 0];
    this.closeSession(session);
    return {
      text: `🏳️ ${this.mention(session.players[playerIndex])} menyerah. ${this.mention(winner)} menang!`,
      mentions: session.players.map(({ userJid }) => userJid),
    };
  }

  private cancel(
    session: Connect4Session | undefined,
    context: Connect4Context
  ): Connect4Result {
    if (!session) return { text: 'Belum ada pertandingan Connect 4 aktif di grup ini.' };
    const playerIndex = this.playerIndex(session, this.contextJids(context));
    if (playerIndex === undefined) {
      return { text: 'Hanya pemain Connect 4 yang dapat membatalkan pertandingan.' };
    }
    this.closeSession(session);
    return {
      text: `🚫 Pertandingan Connect 4 dibatalkan oleh ${this.mention(session.players[playerIndex])}.`,
      mentions: session.players.map(({ userJid }) => userJid),
    };
  }

  private scheduleTurn(session: Connect4Session): void {
    this.clearTimer(session);
    let timer: ReturnType<typeof setTimeout>;
    timer = this.setTimeoutFn(() => {
      if (session.timer !== timer || this.sessions.get(session.groupJid) !== session) return;
      session.timer = undefined;
      const loser = session.players[session.currentTurn];
      const winner = session.players[session.currentTurn === 0 ? 1 : 0];
      this.closeSession(session);
      void this.sendGroupMessage?.(
        session.groupJid,
        `⏰ Waktu giliran ${this.mention(loser)} habis. ${this.mention(winner)} menang Connect 4!`,
        [loser.userJid, winner.userJid]
      ).catch((error: unknown) => {
        defaultLogger.error({ err: error, groupJid: session.groupJid }, 'Gagal mengirim hasil timeout Connect 4');
      });
    }, Math.max(0, this.turnTimeoutMs));
    session.timer = timer;
  }

  private findOpenRow(board: Cell[][], column: number): number {
    for (let row = ROWS - 1; row >= 0; row--) {
      if (board[row]![column] === 0) return row;
    }
    return -1;
  }

  private isWinningMove(board: Cell[][], row: number, column: number, cell: Cell): boolean {
    const directions: readonly (readonly [number, number])[] = [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, -1],
    ];
    return directions.some(([rowStep, columnStep]) => {
      let total = 1;
      total += this.countDirection(board, row, column, rowStep, columnStep, cell);
      total += this.countDirection(board, row, column, -rowStep, -columnStep, cell);
      return total >= 4;
    });
  }

  private countDirection(
    board: Cell[][],
    row: number,
    column: number,
    rowStep: number,
    columnStep: number,
    cell: Cell
  ): number {
    let count = 0;
    let nextRow = row + rowStep;
    let nextColumn = column + columnStep;
    while (
      nextRow >= 0 &&
      nextRow < ROWS &&
      nextColumn >= 0 &&
      nextColumn < COLUMNS &&
      board[nextRow]![nextColumn] === cell
    ) {
      count++;
      nextRow += rowStep;
      nextColumn += columnStep;
    }
    return count;
  }

  private renderBoard(session: Connect4Session): string {
    return [
      BOARD_HEADER,
      ...session.board.map((row) => row.map((cell) => CELL_EMOJI[cell]).join('')),
    ].join('\n');
  }

  private playerFromContext(context: Connect4Context): Connect4Player {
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

  private playerFromJid(userJid: string, displayName?: string): Connect4Player {
    return {
      userJid,
      ...(isPhoneJid(userJid) ? { dmJid: userJid } : {}),
      displayName: displayName?.trim() || jidNumber(userJid),
    };
  }

  private contextJids(context: Connect4Context): string[] {
    return [
      context.participantJid,
      context.senderJid,
      context.senderId,
      context.dmJid,
    ].filter((jid): jid is string => Boolean(jid));
  }

  private playerIndex(
    session: Connect4Session,
    candidates: readonly string[]
  ): 0 | 1 | undefined {
    const index = session.players.findIndex((player) => this.matchesPlayer(player, candidates));
    return index === 0 || index === 1 ? index : undefined;
  }

  private matchesPlayer(player: Connect4Player, candidates: readonly string[]): boolean {
    const candidateSet = new Set(candidates.map(normalizeJid));
    return candidateSet.has(normalizeJid(player.userJid)) ||
      Boolean(player.dmJid && candidateSet.has(normalizeJid(player.dmJid)));
  }

  private samePlayer(left: Connect4Player, right: Connect4Player): boolean {
    return this.matchesPlayer(left, [right.userJid, right.dmJid || '']) ||
      this.matchesPlayer(right, [left.userJid, left.dmJid || '']);
  }

  private mention(player: Connect4Player): string {
    return `@${jidNumber(player.userJid)}`;
  }

  private clearTimer(session: Connect4Session): void {
    if (session.timer) this.clearTimeoutFn(session.timer);
    session.timer = undefined;
  }

  private closeSession(session: Connect4Session): void {
    this.clearTimer(session);
    if (this.sessions.get(session.groupJid) === session) {
      this.sessions.delete(session.groupJid);
    }
  }
}

export const connect4ViewModel = new Connect4ViewModel();
