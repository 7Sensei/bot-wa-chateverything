import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { TebakRepository } from './tebak.repository.js';
import { sealVault } from './vault.js';

const PASSWORD = 'test-password-for-tebak-vault';

test('preloads a level with bounded concurrency, persists images, and retries failed resources', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'tebak-repository-'));
  t.after(() => rm(directory, { recursive: true, force: true }));

  const manifest = Array.from({ length: 20 }, (_, index) => ({
    id: `1-${index + 1}`,
    level: 1,
    file: String(index + 1),
    answer: `jawaban ${index + 1}`,
  }));
  const vaultFile = path.join(directory, 'vault.dat');
  const cacheDir = path.join(directory, 'cache', 'tebak');
  await writeFile(vaultFile, sealVault(Buffer.from(JSON.stringify(manifest)), PASSWORD));

  const fetchCounts = new Map<string, number>();
  let activeRequests = 0;
  let maxActiveRequests = 0;
  const fetchFn: typeof fetch = async (input) => {
    const file = new URL(String(input)).pathname.split('/').pop()?.replace(/\.webp$/, '') || '';
    const count = (fetchCounts.get(file) ?? 0) + 1;
    fetchCounts.set(file, count);
    activeRequests += 1;
    maxActiveRequests = Math.max(maxActiveRequests, activeRequests);
    await new Promise((resolve) => setTimeout(resolve, 5));
    activeRequests -= 1;

    if (file === '1' && count === 1) {
      return new Response('temporary failure', { status: 503 });
    }
    return new Response(`image-${file}`, {
      status: 200,
      headers: { 'content-type': 'image/webp' },
    });
  };
  const repository = new TebakRepository({
    vaultFile,
    getPassword: () => PASSWORD,
    urlTemplate: 'https://images.example.test/{level}/{file}.webp',
    cacheDir,
    maxCacheBytes: 0,
    fetchFn,
  });

  await repository.preloadLevelImages(1);
  assert.equal(fetchCounts.get('1'), 1);
  assert.equal(fetchCounts.size, 20);
  assert.ok(maxActiveRequests > 1);
  assert.ok(maxActiveRequests <= 4);

  const cachedFiles = await readdir(path.join(cacheDir, 'level-1'));
  assert.equal(cachedFiles.length, 19);
  assert.ok(cachedFiles.every((file) => file.endsWith('.webp')));

  const firstItem = repository.getItemsForLevel(1)[0]!;
  const retriedImage = await repository.getImageBuffer(firstItem);
  assert.equal(retriedImage.toString(), 'image-1');
  assert.equal(fetchCounts.get('1'), 2);
  assert.equal((await readdir(path.join(cacheDir, 'level-1'))).length, 20);

  const secondItem = repository.getItemsForLevel(1)[1]!;
  await repository.getImageBuffer(secondItem);
  assert.equal(fetchCounts.get('2'), 1);

  let restartedFetches = 0;
  const restartedRepository = new TebakRepository({
    vaultFile,
    getPassword: () => PASSWORD,
    urlTemplate: 'https://images.example.test/{level}/{file}.webp',
    cacheDir,
    maxCacheBytes: 0,
    fetchFn: async () => {
      restartedFetches += 1;
      return new Response('unexpected network request', {
        status: 200,
        headers: { 'content-type': 'image/webp' },
      });
    },
  });
  await restartedRepository.ensureLoaded();
  const diskImage = await restartedRepository.getImageBuffer(
    restartedRepository.getItemsForLevel(1)[1]!
  );
  assert.equal(diskImage.toString(), 'image-2');
  assert.equal(restartedFetches, 0);
});
