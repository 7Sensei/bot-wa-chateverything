export type HttpRequestErrorKind = 'http' | 'network' | 'timeout' | 'invalid-json';

export class HttpRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly retryAfterSeconds?: number,
    readonly kind: HttpRequestErrorKind = 'http',
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = 'HttpRequestError';
  }
}

export interface HttpCacheOptions {
  maxEntries?: number;
  fetcher?: typeof fetch;
  now?: () => number;
}

export interface HttpJsonOptions {
  ttlMs?: number;
  timeoutMs?: number;
  headers?: Record<string, string>;
  cacheKey?: string;
  skipCache?: boolean;
}

export interface HttpTextOptions extends Omit<HttpJsonOptions, 'cacheKey'> {
  cacheKey?: string;
}

export interface HttpRequestOptions {
  timeoutMs?: number;
  headers?: Record<string, string>;
  method?: string;
  body?: string | null;
}

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

function parseRetryAfter(value: string | null, now: number): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, Math.ceil((date - now) / 1000)) : undefined;
}

function requestHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return 'layanan eksternal';
  }
}

export class HttpJsonCache {
  private readonly maxEntries: number;
  private readonly fetcher: typeof fetch;
  private readonly now: () => number;
  private readonly cache = new Map<string, CacheEntry>();
  private readonly pending = new Map<string, Promise<unknown>>();

  constructor(options: HttpCacheOptions = {}) {
    this.maxEntries = options.maxEntries ?? 250;
    if (!Number.isInteger(this.maxEntries) || this.maxEntries < 0) {
      throw new RangeError('maxEntries harus berupa bilangan bulat non-negatif.');
    }
    this.fetcher = options.fetcher || fetch;
    this.now = options.now || Date.now;
  }

  getJson<T>(url: string, options: HttpJsonOptions = {}): Promise<T> {
    const cacheKey = options.cacheKey ?? `GET:${url}`;
    return this.getOrLoad(
      cacheKey,
      options.ttlMs ?? 0,
      () => this.request(url, {
        timeoutMs: options.timeoutMs,
        headers: { Accept: 'application/json', ...options.headers },
      }, async (response) => {
        this.assertOk(response);
        try {
          return await response.json() as T;
        } catch (error) {
          if (error instanceof HttpRequestError) throw error;
          throw new HttpRequestError(
            `Respons JSON dari ${requestHost(url)} tidak valid.`,
            response.status,
            undefined,
            'invalid-json',
            { cause: error }
          );
        }
      }),
      options.skipCache === true
    );
  }

  getText(url: string, options: HttpTextOptions = {}): Promise<string> {
    const cacheKey = options.cacheKey ?? `GET:text:${url}`;
    return this.getOrLoad(
      cacheKey,
      options.ttlMs ?? 0,
      () => this.request(url, {
        timeoutMs: options.timeoutMs,
        headers: options.headers,
      }, async (response) => {
        this.assertOk(response);
        return response.text();
      }),
      options.skipCache === true
    );
  }

  postJson<T>(
    url: string,
    body: unknown,
    options: Omit<HttpRequestOptions, 'method' | 'body'> = {}
  ): Promise<T> {
    const serialized = JSON.stringify(body);
    if (serialized === undefined) {
      return Promise.reject(new TypeError('Body tidak dapat diserialisasi sebagai JSON.'));
    }
    return this.request(url, {
      method: 'POST',
      timeoutMs: options.timeoutMs,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...options.headers,
      },
      body: serialized,
    }, async (response) => {
      this.assertOk(response);
      try {
        return await response.json() as T;
      } catch (error) {
        if (error instanceof HttpRequestError) throw error;
        throw new HttpRequestError(
          `Respons JSON dari ${requestHost(url)} tidak valid.`,
          response.status,
          undefined,
          'invalid-json',
          { cause: error }
        );
      }
    });
  }

  request<T>(
    url: string,
    options: HttpRequestOptions,
    handleResponse: (response: Response) => Promise<T>
  ): Promise<T> {
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? 10_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    return (async () => {
      try {
        let response: Response;
        try {
          response = await this.fetcher(url, {
            method: options.method ?? 'GET',
            headers: options.headers,
            body: options.body,
            signal: controller.signal,
          });
        } catch (error) {
          throw this.transportError(url, controller, timeoutMs, error);
        }
        try {
          return await handleResponse(response);
        } catch (error) {
          if (controller.signal.aborted) {
            throw this.timeoutError(url, timeoutMs, error);
          }
          throw error;
        }
      } finally {
        clearTimeout(timer);
      }
    })();
  }

  getOrLoad<T>(
    cacheKey: string,
    ttlMs: number,
    load: () => Promise<T>,
    skipCache = false
  ): Promise<T> {
    if (skipCache || ttlMs <= 0 || this.maxEntries === 0) return load();

    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > this.now()) {
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, cached);
      return Promise.resolve(cached.value as T);
    }
    if (cached) this.cache.delete(cacheKey);

    const pending = this.pending.get(cacheKey);
    if (pending) return pending as Promise<T>;

    const promise = load()
      .then((value) => {
        if (this.pending.get(cacheKey) === promise) {
          this.cache.delete(cacheKey);
          this.cache.set(cacheKey, { value, expiresAt: this.now() + ttlMs });
          while (this.cache.size > this.maxEntries) {
            const oldestKey = this.cache.keys().next().value as string | undefined;
            if (oldestKey === undefined) break;
            this.cache.delete(oldestKey);
          }
        }
        return value;
      })
      .finally(() => {
        if (this.pending.get(cacheKey) === promise) this.pending.delete(cacheKey);
      });
    this.pending.set(cacheKey, promise);
    return promise;
  }

  clear(): void {
    this.cache.clear();
    this.pending.clear();
  }

  delete(cacheKey: string): void {
    this.cache.delete(cacheKey);
    this.pending.delete(cacheKey);
  }

  private assertOk(response: Response): void {
    if (response.ok) return;
    const status = response.status;
    const retryAfterSeconds = status === 429
      ? parseRetryAfter(response.headers.get('retry-after'), this.now())
      : undefined;
    const retryText = retryAfterSeconds === undefined
      ? ''
      : ` Coba lagi dalam ${retryAfterSeconds} detik.`;
    const host = requestHost(response.url || 'https://layanan-eksternal.invalid');

    if (status === 429) {
      throw new HttpRequestError(
        `${host} membatasi permintaan (HTTP 429).${retryText}`,
        status,
        retryAfterSeconds
      );
    }
    if (status === 404) {
      throw new HttpRequestError(`Data tidak ditemukan pada ${host} (HTTP 404).`, status);
    }
    if (status === 400) {
      throw new HttpRequestError(`Parameter permintaan ke ${host} tidak valid (HTTP 400).`, status);
    }
    if (status >= 500) {
      throw new HttpRequestError(`${host} sedang bermasalah (HTTP ${status}). Coba lagi nanti.`, status);
    }
    throw new HttpRequestError(`${host} merespons HTTP ${status}.`, status);
  }

  private transportError(
    url: string,
    controller: AbortController,
    timeoutMs: number,
    cause: unknown
  ): HttpRequestError {
    if (
      controller.signal.aborted ||
      (cause instanceof Error && (cause.name === 'TimeoutError' || cause.name === 'AbortError'))
    ) {
      return this.timeoutError(url, timeoutMs, cause);
    }
    return new HttpRequestError(
      `Tidak dapat terhubung ke ${requestHost(url)}. Periksa koneksi lalu coba lagi.`,
      undefined,
      undefined,
      'network',
      { cause }
    );
  }

  private timeoutError(url: string, timeoutMs: number, cause: unknown): HttpRequestError {
    return new HttpRequestError(
      `Permintaan ke ${requestHost(url)} melewati batas waktu ${timeoutMs} ms.`,
      undefined,
      undefined,
      'timeout',
      { cause }
    );
  }
}

export const httpJsonCache = new HttpJsonCache();
