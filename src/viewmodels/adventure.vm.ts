import {
  AdventureStore,
  adventureStore,
  normalizeAdventureUserId,
  type AdventurePlayerProfile,
} from '../stores/adventure.store.js';

interface MonsterEncounter {
  kind: 'monster';
  name: string;
  tier: 'Biasa' | 'Menengah' | 'Elit';
  hp: number;
  atk: number;
  def: number;
  minCoins: number;
  maxCoins: number;
  xp: number;
}

interface TreasureEncounter {
  kind: 'treasure';
  name: 'Peti Harta Karun';
  minCoins: number;
  maxCoins: number;
  xp: number;
}

type HuntEncounter = MonsterEncounter | TreasureEncounter;

export interface AdventureCommandOptions {
  mentionedJids?: readonly string[];
  quotedSenderJid?: string;
  isGroup?: boolean;
}

export interface AdventureCommandResult {
  text: string;
  mentions?: string[];
}

const HUNT_COOLDOWN_MS = 60_000;
const POTION_COST = 50;
const UPGRADE_COST_PER_LEVEL = 150;
const DUEL_REWARD_COINS = 40;
const DUEL_REWARD_XP = 20;

const ENCOUNTERS: readonly HuntEncounter[] = [
  {
    kind: 'monster',
    name: 'Slime Hutan',
    tier: 'Biasa',
    hp: 24,
    atk: 6,
    def: 1,
    minCoins: 20,
    maxCoins: 35,
    xp: 20,
  },
  {
    kind: 'monster',
    name: 'Serigala Liar',
    tier: 'Biasa',
    hp: 34,
    atk: 9,
    def: 2,
    minCoins: 25,
    maxCoins: 45,
    xp: 28,
  },
  {
    kind: 'monster',
    name: 'Goblin Perampok',
    tier: 'Menengah',
    hp: 48,
    atk: 13,
    def: 4,
    minCoins: 45,
    maxCoins: 75,
    xp: 40,
  },
  {
    kind: 'monster',
    name: 'Golem Batu',
    tier: 'Menengah',
    hp: 68,
    atk: 15,
    def: 8,
    minCoins: 55,
    maxCoins: 90,
    xp: 50,
  },
  {
    kind: 'monster',
    name: 'Naga Api',
    tier: 'Elit',
    hp: 90,
    atk: 24,
    def: 7,
    minCoins: 100,
    maxCoins: 160,
    xp: 80,
  },
  {
    kind: 'monster',
    name: 'Raja Iblis',
    tier: 'Elit',
    hp: 105,
    atk: 30,
    def: 9,
    minCoins: 130,
    maxCoins: 200,
    xp: 100,
  },
  {
    kind: 'treasure',
    name: 'Peti Harta Karun',
    minCoins: 35,
    maxCoins: 90,
    xp: 15,
  },
];

function randomUnit(randomFn: () => number): number {
  const value = randomFn();
  if (!Number.isFinite(value)) throw new Error('Sumber angka acak tidak valid.');
  return Math.min(0.9999999999999999, Math.max(0, value));
}

function randomInteger(minimum: number, maximum: number, randomFn: () => number): number {
  return minimum + Math.floor(randomUnit(randomFn) * (maximum - minimum + 1));
}

function jidNumber(userId: string): string {
  return normalizeAdventureUserId(userId).split('@')[0] || userId;
}

function safeDisplayName(value: string): string {
  return value.replace(/@/g, '').replace(/[\r\n]/g, ' ').trim() || 'Petualang';
}

function levelUp(player: AdventurePlayerProfile): number[] {
  const gainedLevels: number[] = [];
  while (player.xp >= player.level * 100) {
    player.xp -= player.level * 100;
    player.level += 1;
    player.maxHp += 15;
    player.atk += 3;
    player.def += 2;
    player.hp = player.maxHp;
    gainedLevels.push(player.level);
  }
  return gainedLevels;
}

function xpProgress(player: AdventurePlayerProfile): string {
  const required = player.level * 100;
  const filled = Math.min(10, Math.floor((player.xp / required) * 10));
  return `${'▓'.repeat(filled)}${'░'.repeat(10 - filled)}`;
}

export class AdventureViewModel {
  private readonly playerQueues = new Map<string, Promise<void>>();

  constructor(
    private readonly store: AdventureStore,
    private readonly nowFn: () => number = Date.now,
    private readonly randomFn: () => number = Math.random
  ) {}

  async handleCommand(
    command: string,
    args: readonly string[],
    senderJid: string,
    senderName?: string,
    options: AdventureCommandOptions = {}
  ): Promise<AdventureCommandResult> {
    const normalizedCommand = command.toLowerCase();
    const subcommand = args[0]?.toLowerCase();
    if (normalizedCommand === 'topberburu' || subcommand === 'top') {
      return { text: await this.getLeaderboard() };
    }
    if (subcommand === 'help') return { text: this.helpText() };
    if (subcommand === 'profil' || subcommand === 'tas') {
      return { text: await this.getProfile(senderJid, senderName) };
    }
    if (subcommand === 'heal' || subcommand === 'potion') {
      return {
        text: await this.withPlayerLocks([senderJid], () => this.heal(senderJid, senderName)),
      };
    }
    if (subcommand === 'upgrade') {
      return {
        text: await this.withPlayerLocks([senderJid], () =>
          this.upgrade(senderJid, senderName, args[1]?.toLowerCase())
        ),
      };
    }
    if (normalizedCommand === 'duel' || subcommand === 'duel') {
      return this.duel(senderJid, senderName, options);
    }
    if (subcommand && !['profil', 'tas', 'heal', 'potion', 'upgrade'].includes(subcommand)) {
      return { text: 'Subperintah tidak dikenal. Ketik *.berburu help* untuk panduan.' };
    }
    return {
      text: await this.withPlayerLocks([senderJid], () => this.hunt(senderJid, senderName)),
    };
  }

  private async hunt(senderJid: string, senderName?: string): Promise<string> {
    const player = await this.getPlayerWithName(senderJid, senderName);
    const now = this.nowFn();
    if (player.lastHuntAt > 0) {
      const elapsed = now - player.lastHuntAt;
      if (elapsed < HUNT_COOLDOWN_MS) {
        const remainingSeconds = Math.ceil((HUNT_COOLDOWN_MS - elapsed) / 1000);
        return `⏳ Kamu masih memulihkan tenaga. Coba berburu lagi dalam *${remainingSeconds} detik*.`;
      }
    }
    if (player.hp < 20) {
      return `❤️ HP-mu hanya *${player.hp}/${player.maxHp}*. Gunakan *.berburu heal* sebelum berburu lagi.`;
    }

    const encounter = ENCOUNTERS[
      Math.floor(randomUnit(this.randomFn) * ENCOUNTERS.length)
    ]!;
    player.lastHuntAt = now;
    if (encounter.kind === 'treasure') {
      const coins = randomInteger(encounter.minCoins, encounter.maxCoins, this.randomFn);
      player.coins += coins;
      player.xp += encounter.xp;
      player.huntsWon += 1;
      const levels = levelUp(player);
      await this.store.upsertPlayer(player);
      return [
        `🎁 *${encounter.name} ditemukan!*`,
        `Kamu memperoleh *+${coins} koin* dan *+${encounter.xp} XP*.`,
        `Saldo: *${player.coins} koin*.`,
        this.levelUpMessage(levels, player),
      ].filter(Boolean).join('\n');
    }

    const result = this.fightMonster(player, encounter);
    if (result.won) {
      const coins = randomInteger(encounter.minCoins, encounter.maxCoins, this.randomFn);
      player.hp = result.remainingHp;
      player.coins += coins;
      player.xp += encounter.xp;
      player.huntsWon += 1;
      const levels = levelUp(player);
      await this.store.upsertPlayer(player);
      return [
        `⚔️ *Berburu — ${encounter.name} (${encounter.tier})*`,
        `Kamu menang dalam ${result.rounds} ronde!`,
        `Hadiah: *+${coins} koin* dan *+${encounter.xp} XP*.`,
        `HP: *${player.hp}/${player.maxHp}* | Koin: *${player.coins}*.`,
        this.levelUpMessage(levels, player),
      ].filter(Boolean).join('\n');
    }

    const damageTaken = player.hp - result.remainingHp;
    player.hp = Math.max(5, player.hp - damageTaken);
    const coinsLost = Math.min(
      player.coins,
      randomInteger(5, 15, this.randomFn)
    );
    player.coins -= coinsLost;
    await this.store.upsertPlayer(player);
    return (
      `💥 *Berburu — ${encounter.name} (${encounter.tier})*\n` +
      `Kamu kalah setelah ${result.rounds} ronde.\n` +
      `HP tersisa: *${player.hp}/${player.maxHp}* | Kehilangan *${coinsLost} koin*.\n` +
      `Level dan XP tidak berkurang. Gunakan *.berburu heal* jika perlu.`
    );
  }

  private fightMonster(
    player: AdventurePlayerProfile,
    monster: MonsterEncounter
  ): { won: boolean; remainingHp: number; rounds: number } {
    let playerHp = player.hp;
    let monsterHp = monster.hp + (player.level - 1) * 8;
    const monsterAtk = monster.atk + (player.level - 1) * 2;
    const monsterDef = monster.def + Math.floor((player.level - 1) / 2);
    let rounds = 0;

    while (playerHp > 0 && monsterHp > 0 && rounds < 30) {
      rounds++;
      const playerDamage = Math.max(
        1,
        player.atk + randomInteger(-2, 3, this.randomFn) - monsterDef
      );
      monsterHp -= playerDamage;
      if (monsterHp <= 0) break;

      const monsterDamage = Math.max(
        1,
        monsterAtk + randomInteger(-2, 3, this.randomFn) - player.def
      );
      playerHp -= monsterDamage;
    }
    return { won: monsterHp <= 0, remainingHp: Math.max(0, playerHp), rounds };
  }

  private async getProfile(senderJid: string, senderName?: string): Promise<string> {
    const player = await this.getPlayerWithName(senderJid, senderName);
    return [
      `🧭 *Profil Petualang — ${safeDisplayName(player.displayName)}*`,
      `Level: *${player.level}* — ${player.xp}/${player.level * 100} XP`,
      `[${xpProgress(player)}]`,
      `HP: *${player.hp}/${player.maxHp}*`,
      `ATK: *${player.atk}* | DEF: *${player.def}*`,
      `Senjata: *Lv. ${player.weaponLevel}* | Armor: *Lv. ${player.armorLevel}*`,
      `Potion: *${player.potions}* | Koin: *${player.coins}*`,
      `Menang berburu: *${player.huntsWon}* | Menang duel: *${player.duelsWon}*`,
    ].join('\n');
  }

  private async heal(senderJid: string, senderName?: string): Promise<string> {
    const player = await this.getPlayerWithName(senderJid, senderName);
    if (player.hp >= player.maxHp) return `❤️ HP-mu sudah penuh: *${player.hp}/${player.maxHp}*.`;

    let boughtPotion = false;
    if (player.potions > 0) {
      player.potions -= 1;
    } else {
      if (player.coins < POTION_COST) {
        return `🧪 Potion habis dan saldo kurang. Potion seharga *${POTION_COST} koin*; saldo kamu *${player.coins} koin*.`;
      }
      player.coins -= POTION_COST;
      boughtPotion = true;
    }

    const healed = Math.min(50, player.maxHp - player.hp);
    player.hp += healed;
    await this.store.upsertPlayer(player);
    return (
      `🧪 Potion ${boughtPotion ? `dibeli seharga ${POTION_COST} koin dan ` : ''}digunakan. ` +
      `HP pulih *+${healed}*: *${player.hp}/${player.maxHp}*.`
    );
  }

  private async upgrade(
    senderJid: string,
    senderName: string | undefined,
    upgradeType?: string
  ): Promise<string> {
    const player = await this.getPlayerWithName(senderJid, senderName);
    if (!upgradeType) {
      return (
        `🛠️ *Harga Upgrade*\n` +
        `• Senjata Lv. ${player.weaponLevel} → ${player.weaponLevel + 1}: *${player.weaponLevel * UPGRADE_COST_PER_LEVEL} koin* (+5 ATK)\n` +
        `• Armor Lv. ${player.armorLevel} → ${player.armorLevel + 1}: *${player.armorLevel * UPGRADE_COST_PER_LEVEL} koin* (+4 DEF, +15 Max HP)\n` +
        `Gunakan *.berburu upgrade senjata* atau *.berburu upgrade armor*.`
      );
    }
    if (upgradeType !== 'senjata' && upgradeType !== 'armor') {
      return 'Pilih jenis upgrade *senjata* atau *armor*.';
    }

    const currentLevel = upgradeType === 'senjata' ? player.weaponLevel : player.armorLevel;
    const cost = currentLevel * UPGRADE_COST_PER_LEVEL;
    if (player.coins < cost) {
      return `Upgrade ${upgradeType} membutuhkan *${cost} koin*, saldo kamu *${player.coins} koin*.`;
    }

    player.coins -= cost;
    if (upgradeType === 'senjata') {
      player.weaponLevel += 1;
      player.atk += 5;
    } else {
      player.armorLevel += 1;
      player.def += 4;
      player.maxHp += 15;
    }
    await this.store.upsertPlayer(player);
    return (
      `✨ Upgrade *${upgradeType}* berhasil ke Lv. ${upgradeType === 'senjata' ? player.weaponLevel : player.armorLevel}!\n` +
      `ATK *${player.atk}* | DEF *${player.def}* | Max HP *${player.maxHp}* | Sisa koin *${player.coins}*.`
    );
  }

  private async duel(
    senderJid: string,
    senderName: string | undefined,
    options: AdventureCommandOptions
  ): Promise<AdventureCommandResult> {
    if (!options.isGroup) return { text: 'Duel petualang hanya bisa dilakukan di chat grup.' };
    const targetJid = options.mentionedJids?.[0] || options.quotedSenderJid;
    if (!targetJid) {
      return { text: 'Tantang lawan dengan *.duel @tag* atau balas pesan lawan dengan *.duel*.' };
    }

    let challengerId: string;
    let opponentId: string;
    try {
      challengerId = normalizeAdventureUserId(senderJid);
      opponentId = normalizeAdventureUserId(targetJid);
    } catch (error) {
      return { text: error instanceof Error ? error.message : 'ID pemain duel tidak valid.' };
    }
    if (challengerId === opponentId) return { text: 'Kamu tidak bisa menantang diri sendiri.' };

    return this.withPlayerLocks([challengerId, opponentId], async () => {
      const challenger = await this.getPlayerWithName(challengerId, senderName);
      const opponent = await this.store.getPlayer(opponentId);
      if (challenger.hp < 20 || opponent.hp < 20) {
        return {
          text: `Duel perlu HP minimal 20 untuk kedua pemain. HP kamu: *${challenger.hp}*; lawan: *${opponent.hp}*. Gunakan *.berburu heal*.`,
        };
      }

      const challengerScore = this.duelScore(challenger);
      const opponentScore = this.duelScore(opponent);
      if (challengerScore === opponentScore) {
        await this.store.upsertPlayer(challenger);
        await this.store.upsertPlayer(opponent);
        return {
          text: `🤝 Duel antara @${jidNumber(challengerId)} dan @${jidNumber(opponentId)} berakhir seri!`,
          mentions: [challengerId, opponentId],
        };
      }

      const winner = challengerScore > opponentScore ? challenger : opponent;
      winner.coins += DUEL_REWARD_COINS;
      winner.xp += DUEL_REWARD_XP;
      winner.duelsWon += 1;
      const levels = levelUp(winner);
      await this.store.upsertPlayer(challenger);
      await this.store.upsertPlayer(opponent);
      const winnerId = winner.userId;
      return {
        text:
          `⚔️ *Duel Petualang!*\n` +
          `@${jidNumber(challengerId)} (ATK ${challenger.atk}, DEF ${challenger.def}) vs ` +
          `@${jidNumber(opponentId)} (ATK ${opponent.atk}, DEF ${opponent.def}).\n` +
          `🏆 Pemenang: @${jidNumber(winnerId)} — *+${DUEL_REWARD_COINS} koin, +${DUEL_REWARD_XP} XP*.\n` +
          `Level: *${winner.level}*${levels.length ? ' (naik level!)' : ''}.`,
        mentions: [challengerId, opponentId],
      };
    });
  }

  private duelScore(player: AdventurePlayerProfile): number {
    return player.atk * 2 +
      player.def * 1.5 +
      player.hp * 0.1 +
      player.level * 3 +
      randomUnit(this.randomFn) * 20;
  }

  private async getLeaderboard(): Promise<string> {
    const players = await this.store.getLeaderboard(10);
    if (players.length === 0) {
      return '🏆 Belum ada petualang di papan peringkat. Ketik *.berburu* untuk mulai!';
    }
    const rows = players.map((player, index) =>
      `${index + 1}. *${safeDisplayName(player.displayName || jidNumber(player.userId))}* — ` +
      `Lv. ${player.level} | 🪙 ${player.coins} koin`
    );
    return `🏆 *Top Petualang*\n\n${rows.join('\n')}`;
  }

  private async getPlayerWithName(
    senderJid: string,
    senderName?: string
  ): Promise<AdventurePlayerProfile> {
    const player = await this.store.getPlayer(senderJid);
    player.displayName = senderName?.trim() || player.displayName || jidNumber(senderJid);
    return player;
  }

  private levelUpMessage(levels: number[], player: AdventurePlayerProfile): string {
    if (levels.length === 0) return '';
    return `🎉 *Naik Level ${levels.map((level) => `→ ${level}`).join(' ')}!* HP penuh, ATK +3, DEF +2 per level (sekarang ${player.level}).`;
  }

  private helpText(): string {
    return (
      `🗺️ *RPG Berburu — Panduan*\n\n` +
      `• *.berburu* / *.hunt* — cari monster atau peti (cooldown 60 detik)\n` +
      `• *.berburu profil* / *.berburu tas* — lihat status petualang\n` +
      `• *.berburu heal* / *.berburu potion* — pulihkan HP dengan potion\n` +
      `• *.berburu upgrade [senjata|armor]* — tingkatkan perlengkapan\n` +
      `• *.duel @tag* — duel PvP (bisa juga reply pesan lawan)\n` +
      `• *.berburu top* / *.topberburu* — lihat Top 10 petualang\n` +
      `• *.berburu help* — tampilkan panduan ini`
    );
  }

  private async withPlayerLocks<T>(
    userIds: readonly string[],
    operation: () => Promise<T>
  ): Promise<T> {
    const keys = [...new Set(userIds.map(normalizeAdventureUserId))].sort();
    const acquired: {
      key: string;
      queue: Promise<void>;
      release: () => void;
    }[] = [];
    try {
      for (const key of keys) {
        const previous = this.playerQueues.get(key) ?? Promise.resolve();
        let release!: () => void;
        const lock = new Promise<void>((resolve) => {
          release = resolve;
        });
        const queue = previous.then(() => lock);
        this.playerQueues.set(key, queue);
        await previous;
        acquired.push({ key, queue, release });
      }
      return await operation();
    } finally {
      for (const { key, queue, release } of acquired.reverse()) {
        release();
        if (this.playerQueues.get(key) === queue) this.playerQueues.delete(key);
      }
    }
  }
}

export const adventureViewModel = new AdventureViewModel(adventureStore);
