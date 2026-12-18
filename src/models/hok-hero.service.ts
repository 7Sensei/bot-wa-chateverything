import hokHeroMetadata from '../data/hok-heroes.json' with { type: 'json' };
import type { HokHeroMetadata, HokHeroMetadataProvider } from './hok-hero-metadata.js';

export interface HokHeroServiceConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseHokBucket: string;
  supabaseHokPrefix: string;
}

export interface HokHero {
  heroName: string;
  skinLabel: string;
  totalSkins: number;
  imageUrl: string;
  metadata?: HokHeroMetadata;
}

export interface HokHeroServiceOptions {
  config: HokHeroServiceConfig;
  fetchImpl?: typeof fetch;
  random?: () => number;
  timeoutMs?: number;
  cacheTtlMs?: number;
  metadata?: HokHeroMetadataProvider;
}

interface StorageObject {
  id: unknown;
  name: string;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const PAGE_SIZE = 200;
const MAX_EMPTY_HERO_RETRIES = 3;
const DEFAULT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const EMPTY_FOLDER = '.emptyFolderPlaceholder';
const IMAGE_EXTENSION = /\.(?:jpe?g|png|webp)$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function storageObjects(payload: unknown): StorageObject[] {
  if (!Array.isArray(payload)) {
    throw new Error('Supabase mengirim daftar aset HOK dengan format yang tidak dikenali.');
  }
  return payload.flatMap((item) => {
    if (!isRecord(item) || typeof item.name !== 'string') return [];
    return [{ id: item.id, name: item.name }];
  });
}

function randomIndex(length: number, random: () => number): number {
  const value = random();
  if (!Number.isFinite(value)) throw new Error('Sumber angka acak HOK tidak valid.');
  return Math.floor(Math.min(0.9999999999999999, Math.max(0, value)) * length);
}

function encodePathSegment(segment: string): string {
  return encodeURIComponent(segment).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function displayHeroName(folder: string): string {
  return folder.replace(/[-_]/g, ' ').trim();
}

function displaySkinLabel(file: string): string {
  const name = file.replace(/\.(?:jpe?g|png|webp)$/i, '');
  if (/^(?:0|default)$/i.test(name)) return 'Skin Default';
  if (/^\d+$/.test(name) && Number(name) >= 1) return `Skin ${Number(name)}`;
  return name;
}

export class HokHeroService {
  private readonly fetchImpl: typeof fetch;
  private readonly random: () => number;
  private readonly timeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly metadata: HokHeroMetadataProvider;
  private readonly foldersCache = new Map<string, CacheEntry<string[]>>();
  private readonly filesCache = new Map<string, CacheEntry<string[]>>();

  constructor(private readonly options: HokHeroServiceOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.random = options.random ?? Math.random;
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.metadata = options.metadata ?? hokHeroMetadata;
    if (!Number.isFinite(this.timeoutMs) || this.timeoutMs <= 0) {
      throw new RangeError('Batas waktu permintaan aset HOK harus positif.');
    }
    if (!Number.isFinite(this.cacheTtlMs) || this.cacheTtlMs < 0) {
      throw new RangeError('TTL cache aset HOK tidak valid.');
    }
  }

  async pickRandomHero(): Promise<HokHero> {
    const { supabaseUrl, supabaseAnonKey, supabaseHokBucket } = this.options.config;
    const baseUrl = supabaseUrl.trim().replace(/\/+$/, '');
    const anonKey = supabaseAnonKey.trim();
    const bucket = supabaseHokBucket.trim();
    if (!baseUrl || !anonKey || !bucket) {
      throw new Error(
        'Fitur .cekmbg belum dikonfigurasi. Isi SUPABASE_URL, SUPABASE_ANON_KEY, dan SUPABASE_HOK_BUCKET di file .env.'
      );
    }
    try {
      const parsedUrl = new URL(baseUrl);
      if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
        throw new Error('URL Supabase harus menggunakan HTTP atau HTTPS.');
      }
    } catch (error) {
      if (error instanceof Error && error.message === 'URL Supabase harus menggunakan HTTP atau HTTPS.') {
        throw error;
      }
      throw new Error('SUPABASE_URL untuk fitur .cekmbg tidak valid.');
    }

    const prefix = this.options.config.supabaseHokPrefix.trim().replace(/^\/+|\/+$/g, '') || 'heroes';
    const folders = await this.getHeroFolders(baseUrl, bucket, prefix, anonKey);
    if (folders.length === 0) {
      throw new Error(
        'Folder hero HOK belum ditemukan. Periksa isi bucket dan pastikan ada policy RLS SELECT pada storage.objects.'
      );
    }

    const remaining = [...folders];
    for (let attempt = 0; attempt < MAX_EMPTY_HERO_RETRIES && remaining.length > 0; attempt += 1) {
      const folder = remaining.splice(randomIndex(remaining.length, this.random), 1)[0]!;
      const files = await this.getHeroFiles(baseUrl, bucket, `${prefix}/${folder}`, anonKey);
      if (files.length === 0) continue;

      const file = files[randomIndex(files.length, this.random)]!;
      const imagePath = [bucket, ...prefix.split('/'), folder, file]
        .map(encodePathSegment)
        .join('/');
      const metadata = this.metadataFor(folder);
      return {
        heroName: displayHeroName(folder),
        skinLabel: displaySkinLabel(file),
        totalSkins: files.length,
        imageUrl: `${baseUrl}/storage/v1/object/public/${imagePath}`,
        ...(metadata ? { metadata } : {}),
      };
    }

    throw new Error(
      'Belum ada skin gambar yang bisa dipakai di folder hero HOK. Pastikan file gambar sudah diunggah ke bucket.'
    );
  }

  async getRandomHero(): Promise<HokHero> {
    return this.pickRandomHero();
  }

  private metadataFor(heroName: string): HokHeroMetadata | undefined {
    const exact = this.metadata[heroName];
    if (exact) return exact;
    const normalizedName = heroName.toLowerCase();
    const match = Object.entries(this.metadata).find(
      ([name]) => name.toLowerCase() === normalizedName
    );
    return match?.[1];
  }

  private async getHeroFolders(
    baseUrl: string,
    bucket: string,
    prefix: string,
    anonKey: string
  ): Promise<string[]> {
    const cached = this.readCache(this.foldersCache, prefix);
    if (cached) return cached;

    const objects = await this.listObjects(baseUrl, bucket, prefix, anonKey);
    const folders = objects
      .filter((object) =>
        object.id === null &&
        object.name !== EMPTY_FOLDER &&
        object.name.trim().length > 0 &&
        !object.name.includes('/') &&
        object.name !== '.' &&
        object.name !== '..'
      )
      .map((object) => object.name);
    this.writeCache(this.foldersCache, prefix, folders);
    return folders;
  }

  private async getHeroFiles(
    baseUrl: string,
    bucket: string,
    prefix: string,
    anonKey: string
  ): Promise<string[]> {
    const cached = this.readCache(this.filesCache, prefix);
    if (cached) return cached;

    const objects = await this.listObjects(baseUrl, bucket, prefix, anonKey);
    const files = objects
      .filter((object) =>
        object.id !== null &&
        object.name !== EMPTY_FOLDER &&
        !object.name.includes('/') &&
        IMAGE_EXTENSION.test(object.name)
      )
      .map((object) => object.name);
    this.writeCache(this.filesCache, prefix, files);
    return files;
  }

  private async listObjects(
    baseUrl: string,
    bucket: string,
    prefix: string,
    anonKey: string
  ): Promise<StorageObject[]> {
    const url = `${baseUrl}/storage/v1/object/list/${encodePathSegment(bucket)}`;
    const headers: Record<string, string> = {
      apikey: anonKey,
      'Content-Type': 'application/json',
    };
    if (/^eyJ[\w-]*\./.test(anonKey)) {
      headers.Authorization = `Bearer ${anonKey}`;
    }

    const allObjects: StorageObject[] = [];
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      let payload: unknown;
      try {
        const response = await this.fetchImpl(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            prefix,
            limit: PAGE_SIZE,
            offset,
            sortBy: { column: 'name', order: 'asc' },
          }),
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(
            `Supabase menolak permintaan daftar aset HOK (HTTP ${response.status}). Periksa akses bucket dan policy RLS SELECT pada storage.objects.`
          );
        }
        payload = await response.json() as unknown;
      } catch (error) {
        if (error instanceof Error && error.message.startsWith('Supabase menolak')) throw error;
        if (controller.signal.aborted) {
          throw new Error('Permintaan gambar HOK timeout. Coba lagi beberapa saat ya.');
        }
        throw new Error('Gagal menghubungi Supabase untuk mengambil gambar HOK. Coba lagi nanti.');
      } finally {
        clearTimeout(timer);
      }

      const page = storageObjects(payload);
      allObjects.push(...page);
      if (page.length < PAGE_SIZE) return allObjects;
    }
  }

  private readCache<T extends readonly unknown[]>(
    cache: Map<string, CacheEntry<T>>,
    key: string
  ): T | null {
    const entry = cache.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      cache.delete(key);
      return null;
    }
    return entry.value;
  }

  private writeCache<T extends readonly unknown[]>(
    cache: Map<string, CacheEntry<T>>,
    key: string,
    value: T
  ): void {
    if (value.length === 0) return;
    cache.set(key, { value, expiresAt: Date.now() + this.cacheTtlMs });
  }
}
