import path from 'node:path';
import { JsonFileStore } from './json-file.store.js';

export const TEBAK_ITEMS_PER_LEVEL = 20;
export const TEBAK_MAX_SKIPS_PER_LEVEL = 3;

export interface TebakLevelProgress {
  answeredIndices: number[];
  skippedIndices: number[];
  completed: boolean;
}

export interface TebakScore {
  name: string;
  points: number;
}

export interface TebakChatProgress {
  currentLevel: number;
  levels: Record<string, TebakLevelProgress>;
  scores: Record<string, TebakScore>;
}

interface TebakStoreData {
  chats: Record<string, TebakChatProgress>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIndexList(value: unknown): value is number[] {
  return Array.isArray(value) &&
    value.every((index) =>
      Number.isInteger(index) && index >= 1 && index <= TEBAK_ITEMS_PER_LEVEL
    );
}

function isLevelProgress(value: unknown): value is TebakLevelProgress {
  return isRecord(value) &&
    isIndexList(value.answeredIndices) &&
    isIndexList(value.skippedIndices) &&
    typeof value.completed === 'boolean';
}

function isScore(value: unknown): value is TebakScore {
  return isRecord(value) &&
    typeof value.name === 'string' &&
    Number.isInteger(value.points) &&
    Number(value.points) >= 0;
}

function isChatProgress(value: unknown): value is TebakChatProgress {
  return isRecord(value) &&
    Number.isInteger(value.currentLevel) &&
    Number(value.currentLevel) >= 1 &&
    isRecord(value.levels) &&
    Object.values(value.levels).every(isLevelProgress) &&
    isRecord(value.scores) &&
    Object.values(value.scores).every(isScore);
}

function createDefaultChatProgress(): TebakChatProgress {
  return { currentLevel: 1, levels: {}, scores: {} };
}

function cloneChatProgress(progress: TebakChatProgress): TebakChatProgress {
  return {
    currentLevel: progress.currentLevel,
    levels: Object.fromEntries(
      Object.entries(progress.levels).map(([level, status]) => [
        level,
        {
          answeredIndices: [...status.answeredIndices],
          skippedIndices: [...status.skippedIndices],
          completed: status.completed,
        },
      ])
    ),
    scores: Object.fromEntries(
      Object.entries(progress.scores).map(([senderJid, score]) => [
        senderJid,
        { ...score },
      ])
    ),
  };
}

function createDefaultLevelProgress(): TebakLevelProgress {
  return { answeredIndices: [], skippedIndices: [], completed: false };
}

export class TebakStore {
  private readonly filePath: string;
  private readonly jsonStore: JsonFileStore<unknown>;

  constructor(filePath = path.resolve(process.cwd(), 'data', 'tebak-progress.json')) {
    this.filePath = path.resolve(filePath);
    this.jsonStore = new JsonFileStore(this.filePath, () => ({ chats: {} }));
  }

  getProgress(chatJid: string): TebakChatProgress {
    this.assertChatJid(chatJid);
    const progress = this.readData().chats[chatJid] ?? createDefaultChatProgress();
    return cloneChatProgress(progress);
  }

  getLevelProgress(chatJid: string, level: number): TebakLevelProgress {
    this.assertLevel(level);
    const status = this.getProgress(chatJid).levels[String(level)] ??
      createDefaultLevelProgress();
    return {
      answeredIndices: [...status.answeredIndices],
      skippedIndices: [...status.skippedIndices],
      completed: status.completed,
    };
  }

  setCurrentLevel(chatJid: string, level: number): void {
    this.assertLevel(level);
    this.updateChat(chatJid, (progress) => {
      progress.currentLevel = level;
    });
  }

  markAnswered(chatJid: string, level: number, index: number): void {
    this.markIndex(chatJid, level, index, 'answeredIndices');
  }

  markSkipped(chatJid: string, level: number, index: number): void {
    this.markIndex(chatJid, level, index, 'skippedIndices');
  }

  setLevelCompleted(chatJid: string, level: number, completed = true): void {
    this.assertLevel(level);
    this.updateChat(chatJid, (progress) => {
      this.ensureLevel(progress, level).completed = completed;
    });
  }

  addScore(chatJid: string, senderJid: string, name: string): TebakScore {
    this.assertChatJid(chatJid);
    if (!senderJid.trim()) throw new Error('JID pemain tidak boleh kosong.');
    let updated!: TebakScore;
    this.updateChat(chatJid, (progress) => {
      const current = progress.scores[senderJid] ?? {
        name: name.trim() || senderJid.split('@')[0] || senderJid,
        points: 0,
      };
      updated = {
        name: name.trim() || current.name,
        points: current.points + 1,
      };
      progress.scores[senderJid] = updated;
    });
    return { ...updated };
  }

  getLeaderboard(chatJid: string, limit = 10): Array<TebakScore & { senderJid: string }> {
    if (!Number.isInteger(limit) || limit < 0) {
      throw new Error('Batas klasemen harus berupa bilangan bulat non-negatif.');
    }
    return Object.entries(this.getProgress(chatJid).scores)
      .map(([senderJid, score]) => ({ senderJid, ...score }))
      .sort((left, right) =>
        right.points - left.points || left.name.localeCompare(right.name)
      )
      .slice(0, limit);
  }

  resetLevel(chatJid: string, level: number): void {
    this.assertLevel(level);
    this.updateChat(chatJid, (progress) => {
      delete progress.levels[String(level)];
      progress.currentLevel = level;
    });
  }

  resetAll(chatJid: string): void {
    this.assertChatJid(chatJid);
    const data = this.readData();
    data.chats[chatJid] = createDefaultChatProgress();
    this.jsonStore.write(data);
  }

  private markIndex(
    chatJid: string,
    level: number,
    index: number,
    key: 'answeredIndices' | 'skippedIndices'
  ): void {
    this.assertLevel(level);
    if (!Number.isInteger(index) || index < 1 || index > TEBAK_ITEMS_PER_LEVEL) {
      throw new Error(`Nomor soal harus berada pada rentang 1-${TEBAK_ITEMS_PER_LEVEL}.`);
    }
    this.updateChat(chatJid, (progress) => {
      const status = this.ensureLevel(progress, level);
      if (!status[key].includes(index)) status[key].push(index);
      status[key].sort((left, right) => left - right);
    });
  }

  private updateChat(
    chatJid: string,
    update: (progress: TebakChatProgress) => void
  ): void {
    this.assertChatJid(chatJid);
    const data = this.readData();
    const progress = cloneChatProgress(
      data.chats[chatJid] ?? createDefaultChatProgress()
    );
    update(progress);
    data.chats[chatJid] = progress;
    this.jsonStore.write(data);
  }

  private ensureLevel(progress: TebakChatProgress, level: number): TebakLevelProgress {
    const key = String(level);
    progress.levels[key] ??= createDefaultLevelProgress();
    return progress.levels[key]!;
  }

  private readData(): TebakStoreData {
    const data = this.jsonStore.read();
    if (!isRecord(data) || !isRecord(data.chats)) {
      throw new Error(`Struktur file progres tebak gambar tidak valid: ${this.filePath}`);
    }
    const chats: Record<string, TebakChatProgress> = {};
    for (const [chatJid, progress] of Object.entries(data.chats)) {
      if (!isChatProgress(progress)) {
        throw new Error(`Struktur file progres tebak gambar tidak valid: ${this.filePath}`);
      }
      chats[chatJid] = progress;
    }
    return { chats };
  }

  private assertChatJid(chatJid: string): void {
    if (!chatJid.trim()) throw new Error('JID grup tidak boleh kosong.');
  }

  private assertLevel(level: number): void {
    if (!Number.isInteger(level) || level < 1) {
      throw new Error('Level harus berupa bilangan bulat positif.');
    }
  }
}
