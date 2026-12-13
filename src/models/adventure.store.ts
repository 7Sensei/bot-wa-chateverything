import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface AdventurePlayerProfile {
  userId: string;
  displayName: string;
  level: number;
  xp: number;
  coins: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  weaponLevel: number;
  armorLevel: number;
  potions: number;
  huntsWon: number;
  duelsWon: number;
  lastHuntAt: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isPositiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 1;
}

function isAdventurePlayer(value: unknown): value is AdventurePlayerProfile {
  return isRecord(value) &&
    typeof value.userId === 'string' &&
    typeof value.displayName === 'string' &&
    isPositiveInteger(value.level) &&
    isNonNegativeNumber(value.xp) &&
    isNonNegativeNumber(value.coins) &&
    isNonNegativeNumber(value.hp) &&
    isPositiveInteger(value.maxHp) &&
    Number(value.hp) <= Number(value.maxHp) &&
    isNonNegativeNumber(value.atk) &&
    isNonNegativeNumber(value.def) &&
    isPositiveInteger(value.weaponLevel) &&
    isPositiveInteger(value.armorLevel) &&
    Number.isInteger(value.potions) && Number(value.potions) >= 0 &&
    Number.isInteger(value.huntsWon) && Number(value.huntsWon) >= 0 &&
    Number.isInteger(value.duelsWon) && Number(value.duelsWon) >= 0 &&
    isNonNegativeNumber(value.lastHuntAt);
}

export function normalizeAdventureUserId(userId: string): string {
  const normalized = userId.trim().toLowerCase();
  if (!normalized) throw new Error('ID petualang tidak boleh kosong.');
  const separator = normalized.indexOf('@');
  if (separator === -1) return normalized.replace(/:\d+$/, '');
  const localPart = normalized.slice(0, separator).replace(/:\d+$/, '');
  const server = normalized.slice(separator + 1);
  if (!localPart || !server || server.includes('@')) {
    throw new Error('Format ID petualang tidak valid.');
  }
  return `${localPart}@${server}`;
}

function clonePlayer(player: AdventurePlayerProfile): AdventurePlayerProfile {
  return { ...player };
}

function createDefaultPlayer(userId: string): AdventurePlayerProfile {
  return {
    userId,
    displayName: userId.split('@')[0] || userId,
    level: 1,
    xp: 0,
    coins: 100,
    hp: 100,
    maxHp: 100,
    atk: 12,
    def: 5,
    weaponLevel: 1,
    armorLevel: 1,
    potions: 2,
    huntsWon: 0,
    duelsWon: 0,
    lastHuntAt: 0,
  };
}

export class AdventureStore {
  private readonly filePath: string;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(filePath = path.resolve(process.cwd(), 'data', 'adventure.json')) {
    this.filePath = path.resolve(filePath);
  }

  async getPlayer(userId: string): Promise<AdventurePlayerProfile> {
    const normalizedId = normalizeAdventureUserId(userId);
    const player = (await this.readAll()).find((entry) => entry.userId === normalizedId);
    return player ? clonePlayer(player) : createDefaultPlayer(normalizedId);
  }

  async upsertPlayer(player: AdventurePlayerProfile): Promise<AdventurePlayerProfile> {
    return this.serialize(async () => {
      const normalizedPlayer: AdventurePlayerProfile = {
        ...player,
        userId: normalizeAdventureUserId(player.userId),
        displayName: player.displayName.trim() || player.userId,
      };
      if (!isAdventurePlayer(normalizedPlayer)) {
        throw new Error('Data profil petualang tidak valid.');
      }

      const players = await this.readAll();
      const index = players.findIndex((entry) => entry.userId === normalizedPlayer.userId);
      if (index >= 0) players[index] = normalizedPlayer;
      else players.push(normalizedPlayer);
      await this.writeAll(players);
      return clonePlayer(normalizedPlayer);
    });
  }

  async getLeaderboard(limit = 10): Promise<AdventurePlayerProfile[]> {
    if (!Number.isInteger(limit) || limit < 0) {
      throw new Error('Batas papan peringkat harus berupa bilangan bulat non-negatif.');
    }
    return (await this.readAll())
      .sort((left, right) =>
        right.level - left.level ||
        right.coins - left.coins ||
        right.xp - left.xp
      )
      .slice(0, limit)
      .map(clonePlayer);
  }

  private async readAll(): Promise<AdventurePlayerProfile[]> {
    let content: string;
    try {
      content = await readFile(this.filePath, 'utf8');
    } catch (error) {
      if (isRecord(error) && error.code === 'ENOENT') return [];
      throw error;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch (error) {
      throw new Error(`File data berburu bukan JSON yang valid: ${this.filePath}`, {
        cause: error,
      });
    }
    if (!Array.isArray(parsed) || !parsed.every(isAdventurePlayer)) {
      throw new Error(`Struktur file data berburu tidak valid: ${this.filePath}`);
    }
    return parsed.map((player) => ({
      ...player,
      userId: normalizeAdventureUserId(player.userId),
    }));
  }

  private async writeAll(players: AdventurePlayerProfile[]): Promise<void> {
    const temporaryPath = `${this.filePath}.tmp`;
    await mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      await writeFile(temporaryPath, `${JSON.stringify(players, null, 2)}\n`, 'utf8');
      await rename(temporaryPath, this.filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true });
      throw error;
    }
  }

  private async serialize<T>(operation: () => Promise<T>): Promise<T> {
    const previous = this.writeQueue;
    let release!: () => void;
    this.writeQueue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }
}

export const adventureStore = new AdventureStore();
