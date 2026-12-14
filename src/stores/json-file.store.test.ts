import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { JsonFileStore } from './json-file.store.js';

test('returns defaultFactory output when the JSON file does not exist', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'json-file-store-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  let factoryCalls = 0;
  const store = new JsonFileStore(path.join(directory, 'missing.json'), () => {
    factoryCalls++;
    return { entries: [] };
  });

  assert.deepEqual(store.read(), { entries: [] });
  assert.deepEqual(store.read(), { entries: [] });
  assert.equal(factoryCalls, 2);
});

test('write and update persist atomically without leaving temporary files', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'json-file-store-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'nested', 'state.json');
  const store = new JsonFileStore(filePath, () => ({ count: 0 }));

  store.write({ count: 4 });
  const updated = store.update((current) => ({ count: current.count + 3 }));
  assert.deepEqual(updated, { count: 7 });
  assert.deepEqual(JSON.parse(await readFile(filePath, 'utf8')), { count: 7 });
  assert.deepEqual(await readdir(path.dirname(filePath)), ['state.json']);
});

test('backs up malformed JSON and returns a fresh default value', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'json-file-store-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'state.json');
  await writeFile(filePath, '{"incomplete":', 'utf8');
  let factoryCalls = 0;
  const store = new JsonFileStore(filePath, () => {
    factoryCalls++;
    return { count: 0 };
  });

  assert.deepEqual(store.read(), { count: 0 });
  assert.equal(factoryCalls, 1);
  const files = await readdir(directory);
  const backupName = files.find((name) => name.startsWith('state.json.corrupt-'));
  assert.ok(backupName);
  assert.equal(await readFile(path.join(directory, backupName), 'utf8'), '{"incomplete":');
  assert.equal(files.includes('state.json'), false);
});
