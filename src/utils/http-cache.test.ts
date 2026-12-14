import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpJsonCache, HttpRequestError } from './http-cache.js';

test('caches JSON until TTL expiry and refreshes the expired entry', async () => {
  let now = 0;
  let requests = 0;
  const cache = new HttpJsonCache({
    now: () => now,
    fetcher: async () => {
      requests++;
      return Response.json({ request: requests });
    },
  });

  assert.deepEqual(await cache.getJson('https://api.example.test/items', { ttlMs: 100 }), { request: 1 });
  assert.deepEqual(await cache.getJson('https://api.example.test/items', { ttlMs: 100 }), { request: 1 });
  now = 100;
  assert.deepEqual(await cache.getJson('https://api.example.test/items', { ttlMs: 100 }), { request: 2 });
  assert.equal(requests, 2);
});

test('evicts the least recently used entry when maxEntries is exceeded', async () => {
  let requests = 0;
  const cache = new HttpJsonCache({
    maxEntries: 2,
    fetcher: async (url) => {
      requests++;
      return Response.json({ url: String(url) });
    },
  });
  const options = { ttlMs: 10_000 };

  await cache.getJson('https://api.example.test/a', options);
  await cache.getJson('https://api.example.test/b', options);
  await cache.getJson('https://api.example.test/a', options);
  await cache.getJson('https://api.example.test/c', options);
  await cache.getJson('https://api.example.test/a', options);
  await cache.getJson('https://api.example.test/b', options);
  assert.equal(requests, 4);
});

test('aborts timed out requests and reports HTTP errors including Retry-After', async () => {
  const timeoutCache = new HttpJsonCache({
    fetcher: async (_url, init) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        reject(new DOMException('Aborted', 'AbortError'));
      }, { once: true });
    }),
  });
  await assert.rejects(
    timeoutCache.getJson('https://slow.example.test/data', { timeoutMs: 5 }),
    (error: unknown) =>
      error instanceof HttpRequestError &&
      error.kind === 'timeout' &&
      /melewati batas waktu/.test(error.message)
  );

  for (const [status, retryAfter, expected] of [
    [429, '15', /15 detik/],
    [404, null, /HTTP 404/],
    [500, null, /HTTP 500/],
  ] as const) {
    const cache = new HttpJsonCache({
      fetcher: async () => new Response('{}', {
        status,
        headers: retryAfter ? { 'Retry-After': retryAfter } : undefined,
      }),
    });
    await assert.rejects(cache.getJson('https://api.example.test/fail'), (error: unknown) =>
      error instanceof HttpRequestError &&
      error.status === status &&
      expected.test(error.message) &&
      (status !== 429 || error.retryAfterSeconds === 15)
    );
  }
});

test('postJson sends JSON and never caches the response', async () => {
  let requests = 0;
  let requestBody = '';
  const cache = new HttpJsonCache({
    fetcher: async (_url, init) => {
      requests++;
      requestBody = String(init?.body);
      return Response.json({ request: requests });
    },
  });
  const url = 'https://api.example.test/v1/validate';

  assert.deepEqual(await cache.postJson(url, { id: 'value' }), { request: 1 });
  assert.deepEqual(await cache.postJson(url, { id: 'value' }), { request: 2 });
  assert.equal(requests, 2);
  assert.equal(requestBody, '{"id":"value"}');
});

test('clear and delete invalidate cached entries', async () => {
  let requests = 0;
  const cache = new HttpJsonCache({
    fetcher: async () => Response.json({ request: ++requests }),
  });
  const options = { ttlMs: 10_000 };

  await cache.getJson('https://api.example.test/a', options);
  cache.delete('GET:https://api.example.test/a');
  await cache.getJson('https://api.example.test/a', options);
  cache.clear();
  await cache.getJson('https://api.example.test/a', options);
  assert.equal(requests, 3);
});
