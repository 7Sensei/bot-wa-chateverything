import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AdventureStore } from '../models/adventure.store.js';
import { AdventureViewModel } from './adventure.vm.js';

const userId = '6281234567890@s.whatsapp.net';
const opponentId = '6289876543210@s.whatsapp.net';

async function withAdventure(
  run: (store: AdventureStore, directory: string) => Promise<void>
): Promise<void> {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'adventure-vm-test-'));
  try {
    await run(new AdventureStore(path.join(directory, 'adventure.json')), directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function sequenceRandom(values: readonly number[]): () => number {
  let index = 0;
  return () => values[index++ % values.length]!;
}

test('hunting uses deterministic encounters, applies the 60-second cooldown, and resets after expiry', async () => {
  await withAdventure(async (store) => {
    let now = 100_000;
    const viewModel = new AdventureViewModel(store, () => now, () => 0);
    const first = await viewModel.handleCommand('berburu', [], userId, 'Rani');
    assert.match(first.text, /Slime Hutan/);
    assert.match(first.text, /menang dalam/);
    assert.match(first.text, /\+\d+ koin/);

    now += 59_999;
    assert.match(
      (await viewModel.handleCommand('hunt', [], userId, 'Rani')).text,
      /dalam \*1 detik\*/
    );
    now += 1;
    const second = await viewModel.handleCommand('adventure', [], userId, 'Rani');
    assert.match(second.text, /Slime Hutan/);
    const player = await store.getPlayer(userId);
    assert.equal(player.huntsWon, 2);
    assert.equal(player.lastHuntAt, now);
  });
});

test('victories grant rewards and carry XP into automatic level-ups', async () => {
  await withAdventure(async (store) => {
    const player = await store.getPlayer(userId);
    await store.upsertPlayer({ ...player, xp: 90 });
    const viewModel = new AdventureViewModel(store, () => 200_000, () => 0);
    const result = await viewModel.handleCommand('berburu', [], userId, 'Dimas');
    assert.match(result.text, /Naik Level/);
    assert.match(result.text, /sekarang 2/);

    const after = await store.getPlayer(userId);
    assert.equal(after.level, 2);
    assert.equal(after.xp, 10);
    assert.equal(after.maxHp, 115);
    assert.equal(after.hp, 115);
    assert.equal(after.atk, 15);
    assert.equal(after.def, 7);
    assert.equal(after.huntsWon, 1);
    assert.ok(after.coins > 100);
  });
});

test('treasure encounters award coins and XP without a combat round', async () => {
  await withAdventure(async (store) => {
    const viewModel = new AdventureViewModel(store, () => 250_000, () => 0.99);
    const result = await viewModel.handleCommand('berburu', [], userId);
    assert.match(result.text, /Peti Harta Karun ditemukan/);
    assert.match(result.text, /\+90 koin/);
    const player = await store.getPlayer(userId);
    assert.equal(player.huntsWon, 1);
    assert.equal(player.coins, 190);
    assert.equal(player.xp, 15);
  });
});

test('defeats reduce HP and coins without reducing level or XP, and low HP blocks hunting', async () => {
  await withAdventure(async (store) => {
    const player = await store.getPlayer(userId);
    await store.upsertPlayer({
      ...player,
      level: 2,
      xp: 75,
      coins: 20,
      hp: 20,
      atk: 1,
      def: 0,
    });
    const viewModel = new AdventureViewModel(store, () => 300_000, () => 0.85);
    const result = await viewModel.handleCommand('berburu', [], userId);
    assert.match(result.text, /Raja Iblis/);
    assert.match(result.text, /kalah/);
    const after = await store.getPlayer(userId);
    assert.equal(after.hp, 5);
    assert.equal(after.coins, 6);
    assert.equal(after.level, 2);
    assert.equal(after.xp, 75);

    const blocked = await viewModel.handleCommand('berburu', [], userId);
    assert.match(blocked.text, /dalam \*60 detik\*/);
    const profile = await store.getPlayer(userId);
    profile.lastHuntAt = 0;
    profile.hp = 19;
    await store.upsertPlayer(profile);
    const lowHp = await viewModel.handleCommand('berburu', [], userId);
    assert.match(lowHp.text, /Gunakan \*\.berburu heal\*/);
  });
});

test('heals with stored potions or buys one for 50 coins when the inventory is empty', async () => {
  await withAdventure(async (store) => {
    const player = await store.getPlayer(userId);
    await store.upsertPlayer({ ...player, hp: 60, potions: 1 });
    const viewModel = new AdventureViewModel(store);
    assert.match((await viewModel.handleCommand('berburu', ['heal'], userId)).text, /HP pulih \*\+40\*/);
    let after = await store.getPlayer(userId);
    assert.equal(after.hp, 100);
    assert.equal(after.potions, 0);

    await store.upsertPlayer({ ...after, hp: 50, coins: 100 });
    const bought = await viewModel.handleCommand('adventure', ['potion'], userId);
    assert.match(bought.text, /dibeli seharga 50 koin/);
    after = await store.getPlayer(userId);
    assert.equal(after.hp, 100);
    assert.equal(after.coins, 50);
    assert.equal(after.potions, 0);

    await store.upsertPlayer({ ...after, hp: 40, coins: 20 });
    const insufficient = await viewModel.handleCommand('berburu', ['heal'], userId);
    assert.match(insufficient.text, /saldo kurang/);
    assert.equal((await store.getPlayer(userId)).hp, 40);
  });
});

test('weapon and armor upgrades charge current-level prices and update matching stats', async () => {
  await withAdventure(async (store) => {
    const player = await store.getPlayer(userId);
    await store.upsertPlayer({ ...player, coins: 500 });
    const viewModel = new AdventureViewModel(store);
    const prices = await viewModel.handleCommand('berburu', ['upgrade'], userId);
    assert.match(prices.text, /Senjata Lv\. 1 → 2: \*150 koin\*/);
    assert.match(prices.text, /Armor Lv\. 1 → 2: \*150 koin\*/);

    assert.match((await viewModel.handleCommand('berburu', ['upgrade', 'senjata'], userId)).text, /berhasil ke Lv\. 2/);
    assert.match((await viewModel.handleCommand('berburu', ['upgrade', 'armor'], userId)).text, /berhasil ke Lv\. 2/);
    const upgraded = await store.getPlayer(userId);
    assert.equal(upgraded.weaponLevel, 2);
    assert.equal(upgraded.armorLevel, 2);
    assert.equal(upgraded.atk, 17);
    assert.equal(upgraded.def, 9);
    assert.equal(upgraded.maxHp, 115);
    assert.equal(upgraded.coins, 200);

    const poor = await store.getPlayer(opponentId);
    await store.upsertPlayer({ ...poor, coins: 10 });
    assert.match((await viewModel.handleCommand('berburu', ['upgrade', 'senjata'], opponentId)).text, /membutuhkan \*150 koin\*/);
    assert.equal((await store.getPlayer(opponentId)).weaponLevel, 1);
  });
});

test('duels validate targets and HP, award the winner, and include both mentions', async () => {
  await withAdventure(async (store) => {
    const challenger = await store.getPlayer(userId);
    await store.upsertPlayer({
      ...challenger,
      displayName: 'Petarung',
      atk: 80,
      def: 50,
    });
    const viewModel = new AdventureViewModel(store, Date.now, () => 0);
    const privateDuel = await viewModel.handleCommand('duel', [], userId, 'Petarung', {
      isGroup: false,
      mentionedJids: [opponentId],
    });
    assert.match(privateDuel.text, /hanya bisa dilakukan di chat grup/i);

    const selfDuel = await viewModel.handleCommand('duel', [], userId, 'Petarung', {
      isGroup: true,
      mentionedJids: [userId],
    });
    assert.match(selfDuel.text, /tidak bisa menantang diri sendiri/i);

    const result = await viewModel.handleCommand('duel', [], userId, 'Petarung', {
      isGroup: true,
      mentionedJids: [opponentId],
    });
    assert.match(result.text, /Pemenang: @6281234567890/);
    assert.match(result.text, /\+40 koin, \+20 XP/);
    assert.deepEqual(result.mentions, [userId, opponentId]);
    const after = await store.getPlayer(userId);
    assert.equal(after.duelsWon, 1);
    assert.equal(after.coins, 140);
    assert.equal(after.xp, 20);
  });
});

test('duels also resolve reply targets and the leaderboard uses level, coins, then XP', async () => {
  await withAdventure(async (store) => {
    const first = await store.getPlayer(userId);
    const second = await store.getPlayer(opponentId);
    const third = await store.getPlayer('third@s.whatsapp.net');
    await store.upsertPlayer({
      ...first,
      displayName: 'Ayu',
      level: 4,
      coins: 0,
      xp: 20,
      atk: 80,
      def: 50,
    });
    await store.upsertPlayer({ ...second, displayName: 'Budi', level: 4, coins: 200, xp: 10 });
    await store.upsertPlayer({ ...third, displayName: 'Citra', level: 4, coins: 100, xp: 80 });

    const viewModel = new AdventureViewModel(store, Date.now, sequenceRandom([0]));
    const replyDuel = await viewModel.handleCommand('duel', [], userId, 'Ayu', {
      isGroup: true,
      quotedSenderJid: opponentId,
    });
    assert.match(replyDuel.text, /Duel Petualang/);

    const profile = await viewModel.handleCommand('berburu', ['profil'], userId, 'Ayu');
    assert.match(profile.text, /Profil Petualang/);
    assert.match(profile.text, /Menang berburu:/);
    const leaderboard = await viewModel.handleCommand('topberburu', [], userId);
    assert.ok(leaderboard.text.indexOf('Budi') < leaderboard.text.indexOf('Citra'));
    assert.ok(leaderboard.text.indexOf('Citra') < leaderboard.text.indexOf('Ayu'));
    assert.doesNotMatch(leaderboard.text, /@(?:all|everyone)/i);

    const help = await viewModel.handleCommand('berburu', ['help'], userId);
    assert.match(help.text, /RPG Berburu — Panduan/);
  });
});
