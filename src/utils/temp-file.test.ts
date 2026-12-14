import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { cleanupTempDir, deleteTempFile, writeTempFile } from './temp-file.js';

test('temporary files use UUID names, persist data, and can be removed', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'safe-temp-file-'));
  t.after(() => rm(directory, { recursive: true, force: true }));

  const filePath = await writeTempFile(Buffer.from('temporary data'), 'txt', directory);
  assert.match(path.basename(filePath), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.txt$/i);
  assert.equal((await readFile(filePath, 'utf8')), 'temporary data');

  await deleteTempFile(filePath);
  assert.deepEqual(await readdir(directory), []);
});

test('startup cleanup removes orphan files older than fifteen minutes only', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'orphan-temp-file-'));
  t.after(() => rm(directory, { recursive: true, force: true }));

  const now = Date.now();
  const oldFile = path.join(directory, 'orphan.tmp');
  await writeFile(oldFile, 'old');
  const oldDate = new Date(now - 16 * 60 * 1000);
  await utimes(oldFile, oldDate, oldDate);
  const recentFile = await writeTempFile(Buffer.from('recent'), 'txt', directory);

  await cleanupTempDir(directory, now);
  assert.deepEqual(await readdir(directory), [path.basename(recentFile)]);
});
