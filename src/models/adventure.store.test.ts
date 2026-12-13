import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  AdventureStore,
  type AdventurePlayerProfile,
} from './adventure.store.js';

function player(
  userId: string,
  displayName: string,
  level: number,
  coins: number,
  xp: number
): AdventurePlayerProfile {
  return {
    userId,
    displayName,
    level,
    xp,
    coins,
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

async function withStore(
  run: (store: AdventureStore, filePath: string) => Promise<void>
): Promise<void> {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'adventure-store-test-'));
  const filePath = path.join(directory, 'nested', 'adventure.json');
  try {
    await run(new AdventureStore(filePath), filePath);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test('creates default profiles and persists normalized player data as formatted JSON', async () => {
  await withStore(async (store, filePath) => {
    const fresh = await store.getPlayer('6281234567890:4@S.WHATSAPP.NET');
    assert.deepEqual(fresh, {
      userId: '6281234567890@s.whatsapp.net',
      displayName: '6281234567890',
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
    });
    await store.upsertPlayer({ ...fresh, displayName: 'Petualang', coins: 245, xp: 30 });

    const reopened = new AdventureStore(filePath);
    const persisted = await reopened.getPlayer('6281234567890@s.whatsapp.net');
    assert.equal(persisted.displayName, 'Petualang');
    assert.equal(persisted.coins, 245);
    assert.equal(persisted.xp, 30);
    assert.match(await readFile(filePath, 'utf8'), /^\[\n  \{/);
  });
});

test('leaderboard sorts by level, coins, then XP and limits results', async () => {
  await withStore(async (store) => {
    await store.upsertPlayer(player('player-a@s.whatsapp.net', 'A', 3, 100, 20));
    await store.upsertPlayer(player('player-b@s.whatsapp.net', 'B', 3, 200, 10));
    await store.upsertPlayer(player('player-c@s.whatsapp.net', 'C', 4, 1, 0));
    await store.upsertPlayer(player('player-d@s.whatsapp.net', 'D', 3, 100, 50));
    assert.deepEqual(
      (await store.getLeaderboard(3)).map(({ displayName }) => displayName),
      ['C', 'B', 'D']
    );
    await assert.rejects(() => store.getLeaderboard(-1), /bilangan bulat non-negatif/);
  });
});

test('rejects invalid profiles instead of persisting corrupt data', async () => {
  await withStore(async (store) => {
    const invalid = player('player@s.whatsapp.net', 'Player', 1, 10, 0);
    invalid.hp = 101;
    await assert.rejects(() => store.upsertPlayer(invalid), /Data profil petualang tidak valid/);
  });
});
