import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { TebakStore } from './tebak.store.js';

test('tebak progress, scores, and resets are isolated and persisted per group', (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'tebak-store-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'progress.json');
  const store = new TebakStore(filePath);

  store.setCurrentLevel('group-a@g.us', 4);
  store.markAnswered('group-a@g.us', 4, 1);
  store.markSkipped('group-a@g.us', 4, 2);
  store.addScore('group-a@g.us', 'player-a@s.whatsapp.net', 'Pemain A');
  store.addScore('group-a@g.us', 'player-a@s.whatsapp.net', 'Pemain A');

  store.setCurrentLevel('group-b@g.us', 2);
  store.markAnswered('group-b@g.us', 2, 1);
  store.addScore('group-b@g.us', 'player-b@s.whatsapp.net', 'Pemain B');

  const persistedStore = new TebakStore(filePath);
  assert.equal(persistedStore.getProgress('group-a@g.us').currentLevel, 4);
  assert.deepEqual(persistedStore.getLevelProgress('group-a@g.us', 4), {
    answeredIndices: [1],
    skippedIndices: [2],
    completed: false,
  });
  assert.deepEqual(persistedStore.getLeaderboard('group-a@g.us'), [{
    senderJid: 'player-a@s.whatsapp.net',
    name: 'Pemain A',
    points: 2,
  }]);

  store.resetLevel('group-a@g.us', 4);
  assert.deepEqual(store.getLevelProgress('group-a@g.us', 4), {
    answeredIndices: [],
    skippedIndices: [],
    completed: false,
  });
  assert.equal(store.getProgress('group-a@g.us').currentLevel, 4);
  assert.equal(store.getLeaderboard('group-a@g.us')[0]?.points, 2);
  assert.deepEqual(store.getProgress('group-b@g.us').levels['2']?.answeredIndices, [1]);

  store.resetAll('group-a@g.us');
  assert.deepEqual(store.getProgress('group-a@g.us'), {
    currentLevel: 1,
    levels: {},
    scores: {},
  });
  assert.deepEqual(store.getProgress('group-b@g.us'), {
    currentLevel: 2,
    levels: {
      '2': { answeredIndices: [1], skippedIndices: [], completed: false },
    },
    scores: {
      'player-b@s.whatsapp.net': { name: 'Pemain B', points: 1 },
    },
  });
});
