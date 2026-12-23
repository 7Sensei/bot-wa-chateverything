const DEFAULT_SUPABASE_URL = 'https://yelxmzpwzidjauxzvwye.supabase.co';
const DEFAULT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export interface StickerPack {
  slug: string;
  title: string;
  category: string;
  count: number;
  hasAudio: boolean;
  manifestUrl: string;
  stickers: StickerPackItem[];
}

export interface StickerPackItem {
  id: string;
  src: string;
  audio?: string;
  durationMs?: number;
}

export interface StickerPackManifest {
  slug: string;
  count: number;
  hasAudio: boolean;
  items: StickerPackItem[];
}

export interface StickerPackServiceOptions {
  supabaseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  cacheTtlMs?: number;
  nowFn?: () => number;
}

export class StickerPackNotFoundError extends Error {
  constructor(slug: string) {
    super(`Pack "${slug}" tidak ditemukan.`);
    this.name = 'StickerPackNotFoundError';
  }
}

export class StickerPackServiceError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'StickerPackServiceError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new StickerPackServiceError(`Data sticker pack tidak valid: field ${field} kosong.`);
  }
  return value.trim();
}

function requiredCount(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new StickerPackServiceError(`Data sticker pack tidak valid: field ${field} bukan jumlah yang valid.`);
  }
  return value;
}

function requiredBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw new StickerPackServiceError(`Data sticker pack tidak valid: field ${field} bukan nilai boolean.`);
  }
  return value;
}

function validAssetUrl(value: unknown, field: string): string {
  const rawUrl = requiredString(value, field);
  try {
    const url = new URL(rawUrl);
    if (url.protocol === 'https:' || url.protocol === 'http:') return rawUrl;
  } catch {
    // Report malformed and unsupported URLs uniformly below.
  }
  throw new StickerPackServiceError(`Data sticker pack tidak valid: URL ${field} tidak dapat digunakan.`);
}

function parseItem(value: unknown): StickerPackItem {
  if (!isRecord(value)) {
    throw new StickerPackServiceError('Data sticker pack tidak valid: item bukan objek.');
  }
  const rawId = value.id;
  if (typeof rawId !== 'string' && typeof rawId !== 'number') {
    throw new StickerPackServiceError('Data sticker pack tidak valid: ID item tidak dikenali.');
  }
  const item: StickerPackItem = {
    id: String(rawId),
    src: validAssetUrl(value.src, 'src'),
  };
  if (value.audio !== undefined && value.audio !== null && value.audio !== '') {
    item.audio = validAssetUrl(value.audio, 'audio');
  }
  if (value.durationMs !== undefined) {
    if (typeof value.durationMs !== 'number' ||
      !Number.isFinite(value.durationMs) ||
      value.durationMs <= 0) {
      throw new StickerPackServiceError(
        'Data sticker pack tidak valid: durationMs harus berupa angka positif.'
      );
    }
    item.durationMs = value.durationMs;
  }
  return item;
}

function parsePacks(payload: unknown): StickerPack[] {
  if (!Array.isArray(payload)) {
    throw new StickerPackServiceError('Daftar sticker pack memiliki format yang tidak dikenali.');
  }
  return payload.map((value) => {
    if (!isRecord(value) || !Array.isArray(value.stickers)) {
      throw new StickerPackServiceError('Daftar sticker pack memiliki format yang tidak dikenali.');
    }
    return {
      slug: requiredString(value.slug, 'slug'),
      title: requiredString(value.title, 'title'),
      category: requiredString(value.category, 'category'),
      count: requiredCount(value.count, 'count'),
      hasAudio: requiredBoolean(value.hasAudio, 'hasAudio'),
      manifestUrl: validAssetUrl(value.manifestUrl, 'manifestUrl'),
      stickers: value.stickers.map(parseItem),
    };
  });
}

function parseManifest(payload: unknown, expectedSlug: string): StickerPackManifest {
  if (!isRecord(payload) || !Array.isArray(payload.items)) {
    throw new StickerPackServiceError('Manifest sticker pack memiliki format yang tidak dikenali.');
  }
  const slug = requiredString(payload.slug, 'slug');
  if (slug.toLowerCase() !== expectedSlug.toLowerCase()) {
    throw new StickerPackServiceError('Manifest yang diterima tidak cocok dengan pack yang diminta.');
  }
  return {
    slug,
    count: requiredCount(payload.count, 'count'),
    hasAudio: requiredBoolean(payload.hasAudio, 'hasAudio'),
    items: payload.items.map(parseItem),
  };
}

export class StickerPackService {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly nowFn: () => number;
  private packsCache: { value: StickerPack[]; expiresAt: number } | null = null;
  private packsRequest: Promise<StickerPack[]> | null = null;

  constructor(options: StickerPackServiceOptions = {}) {
    this.baseUrl = (options.supabaseUrl ?? process.env.SUPABASE_URL ?? DEFAULT_SUPABASE_URL)
      .trim()
      .replace(/\/+$/, '') || DEFAULT_SUPABASE_URL;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.nowFn = options.nowFn ?? Date.now;
    if (!Number.isFinite(this.timeoutMs) || this.timeoutMs <= 0) {
      throw new RangeError('Batas waktu permintaan sticker pack harus positif.');
    }
    if (!Number.isFinite(this.cacheTtlMs) || this.cacheTtlMs < 0) {
      throw new RangeError('TTL cache sticker pack tidak valid.');
    }
    try {
      const url = new URL(this.baseUrl);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error();
    } catch {
      throw new Error('SUPABASE_URL untuk sticker pack tidak valid.');
    }
  }

  async getStickerPacks(forceRefresh = false): Promise<StickerPack[]> {
    if (!forceRefresh && this.packsCache && this.packsCache.expiresAt > this.nowFn()) {
      return this.packsCache.value;
    }
    if (!forceRefresh && this.packsRequest) return this.packsRequest;

    const request = this.getJson(`${this.publicBaseUrl()}/packs.json`)
      .then(parsePacks)
      .then((packs) => {
        if (packs.length > 0 && this.cacheTtlMs > 0) {
          this.packsCache = { value: packs, expiresAt: this.nowFn() + this.cacheTtlMs };
        }
        return packs;
      })
      .finally(() => {
        if (this.packsRequest === request) this.packsRequest = null;
      });
    if (!forceRefresh) this.packsRequest = request;
    return request;
  }

  async getStickerPackManifest(slug: string): Promise<StickerPackManifest> {
    const normalizedSlug = slug.trim();
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(normalizedSlug)) {
      throw new StickerPackNotFoundError(normalizedSlug || slug);
    }
    const encodedSlug = encodeURIComponent(normalizedSlug);
    const url = `${this.publicBaseUrl()}/pack/${encodedSlug}/manifest.json`;
    const payload = await this.getJson(url, true);
    return parseManifest(payload, normalizedSlug);
  }

  private publicBaseUrl(): string {
    return `${this.baseUrl}/storage/v1/object/public/assets-stickers`;
  }

  private async getJson(url: string, manifest = false): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (response.status === 404 && manifest) {
        const slug = decodeURIComponent(new URL(url).pathname.split('/').slice(-2, -1)[0] ?? '');
        throw new StickerPackNotFoundError(slug);
      }
      if (!response.ok) {
        throw new StickerPackServiceError(
          `Gagal mengambil data sticker pack (HTTP ${response.status}).`
        );
      }
      try {
        return await response.json() as unknown;
      } catch (error) {
        throw new StickerPackServiceError('Respons sticker pack bukan JSON yang valid.', { cause: error });
      }
    } catch (error) {
      if (error instanceof StickerPackServiceError || error instanceof StickerPackNotFoundError) {
        throw error;
      }
      if (controller.signal.aborted) {
        throw new StickerPackServiceError('Permintaan sticker pack timeout. Coba lagi sebentar ya.', {
          cause: error,
        });
      }
      throw new StickerPackServiceError('Gagal menghubungi Supabase untuk mengambil sticker pack.', {
        cause: error,
      });
    } finally {
      clearTimeout(timer);
    }
  }
}
