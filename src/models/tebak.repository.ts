import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { openVault } from './vault.js';
import { parseManifest, type TebakItem } from './tebak-manifest.js';

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 15_000;

export interface TebakRepositoryDeps {
  vaultFile?: string;
  getPassword?: () => string;
  urlTemplate?: string;
  cacheDir?: string;
  maxCacheBytes?: number;
  cooldownMs?: number;
  now?: () => number;
  readFile?: (filePath: string) => Promise<Buffer>;
  fetchFn?: typeof fetch;
}

/**
 * Menggabungkan daftar angka level berurutan menjadi rentang ringkas, misal "1-3, 5, 7-9".
 */
export function formatLevelRange(levels: number[]): string {
  if (levels.length === 0) return '-';
  const sorted = [...new Set(levels)].sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0]!;
  let prev = start;

  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i]!;
    if (cur === prev + 1) {
      prev = cur;
    } else {
      ranges.push(start === prev ? `${start}` : `${start}-${prev}`);
      start = cur;
      prev = cur;
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}-${prev}`);
  return ranges.join(', ');
}

export class TebakRepository {
  private byLevel = new Map<number, TebakItem[]>();
  private levels: number[] = [];
  private totalItems = 0;
  private loaded = false;

  private decks = new Map<string, TebakItem[]>();
  private initializedDecks = new Set<string>();
  private lastAskByChat = new Map<string, number>();
  private readonly imageCache = new Map<string, Buffer>();
  private readonly pendingImages = new Map<string, Promise<Buffer>>();
  private imageCacheBytes = 0;

  private readonly vaultFile: string;
  private readonly getPassword: () => string;
  private readonly urlTemplate: string;
  private readonly cacheDir: string;
  private readonly maxCacheBytes: number;
  private readonly cooldownMs: number;
  private readonly now: () => number;
  private readonly readFile: (filePath: string) => Promise<Buffer>;
  private readonly fetchFn: typeof fetch;

  constructor(deps: TebakRepositoryDeps = {}) {
    this.vaultFile = deps.vaultFile ?? config.tebakVaultFile;
    this.getPassword = deps.getPassword ?? (() => config.tebakVaultPassword);
    this.urlTemplate = deps.urlTemplate ?? config.tebakImageUrlTemplate;
    this.cacheDir = deps.cacheDir ?? path.resolve(process.cwd(), 'data', 'cache', 'tebak');
    this.maxCacheBytes = deps.maxCacheBytes ?? config.tebakImageCacheMB * 1024 * 1024;
    this.cooldownMs = deps.cooldownMs ?? 5_000;
    this.now = deps.now ?? (() => Date.now());
    this.readFile = deps.readFile ?? ((p) => fs.readFile(p));
    this.fetchFn = deps.fetchFn ?? fetch;
  }

  /**
   * Memeriksa apakah password vault dan URL template valid
   */
  isConfigured(): boolean {
    const pwd = this.getPassword();
    if (!pwd || !this.urlTemplate) return false;
    return this.urlTemplate.startsWith('https://') && this.urlTemplate.includes('{file}');
  }

  isOnCooldown(chatId: string): boolean {
    const last = this.lastAskByChat.get(chatId);
    return last !== undefined && this.now() - last < this.cooldownMs;
  }

  markAsked(chatId: string): void {
    this.lastAskByChat.set(chatId, this.now());
  }

  /**
   * Memuat data soal dari file vault terenkripsi secara lazy (hanya sekali di memori)
   */
  async ensureLoaded(): Promise<void> {
    if (this.loaded) return;

    const password = this.getPassword();
    const blob = await this.readFile(this.vaultFile);
    const plain = openVault(blob, password);
    const parsedJson = JSON.parse(plain.toString('utf8')) as unknown;
    const { items, skipped } = parseManifest(parsedJson);

    logger.info({ items: items.length, skipped }, 'Vault soal tebak gambar dimuat ke memori');

    if (items.length === 0) {
      throw new Error('Tidak ada soal valid di dalam vault.');
    }

    const grouped = new Map<number, TebakItem[]>();
    for (const item of items) {
      const arr = grouped.get(item.level);
      if (arr) {
        arr.push(item);
      } else {
        grouped.set(item.level, [item]);
      }
    }

    this.byLevel = grouped;
    this.levels = Array.from(grouped.keys()).sort((a, b) => a - b);
    this.totalItems = items.length;
    this.loaded = true;
  }

  getLevels(): number[] {
    return this.levels;
  }

  getLevelRangeText(): string {
    return formatLevelRange(this.levels);
  }

  getTotalItems(): number {
    return this.totalItems;
  }

  hasLevel(level: number): boolean {
    return this.byLevel.has(level);
  }

  getLevelCount(level: number): number {
    return this.byLevel.get(level)?.length ?? 0;
  }

  getItemsForLevel(level: number): TebakItem[] {
    return [...(this.byLevel.get(level) ?? [])].sort((left, right) => {
      const leftNumber = Number(left.file);
      const rightNumber = Number(right.file);
      if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
        return leftNumber - rightNumber;
      }
      return left.file.localeCompare(right.file);
    });
  }

  /**
   * Mengambil satu soal acak dari level tertentu tanpa pengulangan per chatId+level
   */
  drawFromLevel(chatId: string, level: number): { item: TebakItem; reshuffled: boolean } | null {
    const pool = this.byLevel.get(level);
    if (!pool || pool.length === 0) return null;

    const key = `${chatId}:${level}`;
    let deck = this.decks.get(key);
    let reshuffled = false;

    if (!deck || deck.length === 0) {
      if (this.initializedDecks.has(key)) {
        reshuffled = true;
      }
      deck = [...pool];
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = deck[i]!;
        deck[i] = deck[j]!;
        deck[j] = tmp;
      }
      this.decks.set(key, deck);
      this.initializedDecks.add(key);
    }

    const item = deck.pop()!;
    return { item, reshuffled };
  }

  private buildImageUrl(item: TebakItem): string {
    return this.urlTemplate
      .replaceAll('{level}', String(item.level))
      .replaceAll('{file}', encodeURIComponent(item.file));
  }

  private safeUrlForLog(url: string): string {
    return url.split('?')[0] ?? url;
  }

  private imageCacheKey(item: TebakItem): string {
    return `${item.level}:${item.id}`;
  }

  private getImageIndex(item: TebakItem): number {
    const index = this.getItemsForLevel(item.level).findIndex(({ id }) => id === item.id);
    if (index >= 0) return index + 1;
    const fileIndex = Number(item.file);
    return Number.isInteger(fileIndex) && fileIndex > 0 ? fileIndex : 0;
  }

  private getLevelCacheDir(level: number): string {
    return path.join(this.cacheDir, `level-${level}`);
  }

  private getMemoryImage(key: string): Buffer | undefined {
    const image = this.imageCache.get(key);
    if (!image) return undefined;
    this.imageCache.delete(key);
    this.imageCache.set(key, image);
    return image;
  }

  private rememberImage(key: string, image: Buffer): void {
    const previous = this.imageCache.get(key);
    if (previous) this.imageCacheBytes -= previous.length;
    this.imageCache.delete(key);
    this.imageCache.set(key, image);
    this.imageCacheBytes += image.length;

    while (
      this.maxCacheBytes > 0 &&
      this.imageCacheBytes > this.maxCacheBytes &&
      this.imageCache.size > 1
    ) {
      const oldestKey = this.imageCache.keys().next().value as string | undefined;
      if (!oldestKey) break;
      const oldestImage = this.imageCache.get(oldestKey);
      this.imageCache.delete(oldestKey);
      this.imageCacheBytes -= oldestImage?.length ?? 0;
    }
    if (this.maxCacheBytes > 0 && this.imageCacheBytes > this.maxCacheBytes) {
      this.imageCache.delete(key);
      this.imageCacheBytes -= image.length;
    }
  }

  private async findDiskImage(index: number, levelDir: string): Promise<string | null> {
    try {
      const entries = await fs.readdir(levelDir, { withFileTypes: true });
      const file = entries.find((entry) =>
        entry.isFile() && new RegExp(`^${index}\\.[a-z0-9]+$`, 'i').test(entry.name)
      );
      return file ? path.join(levelDir, file.name) : null;
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null;
      throw error;
    }
  }

  private getImageExtension(contentType: string): string {
    const subtype = contentType.split('/')[1]?.split(';')[0]?.trim().toLowerCase();
    if (subtype === 'jpeg' || subtype === 'pjpeg') return 'jpg';
    if (subtype && /^[a-z0-9]+$/.test(subtype)) return subtype;
    return 'img';
  }

  private async cacheImageAtomically(
    levelDir: string,
    index: number,
    contentType: string,
    image: Buffer
  ): Promise<void> {
    await fs.mkdir(levelDir, { recursive: true });
    const cacheFile = path.join(levelDir, `${index}.${this.getImageExtension(contentType)}`);
    const temporaryFile = `${cacheFile}.${process.pid}.${randomUUID()}.tmp`;
    try {
      await fs.writeFile(temporaryFile, image);
      await fs.rename(temporaryFile, cacheFile);
    } catch (error) {
      await fs.unlink(temporaryFile).catch(() => undefined);
      throw error;
    }
  }

  /**
   * Mengunduh seluruh gambar dalam satu level dengan konkurensi terbatas.
   * Kegagalan satu gambar tidak menghentikan preload gambar lainnya.
   */
  async preloadLevelImages(level: number, concurrency = 4): Promise<void> {
    await this.ensureLoaded();
    const items = this.getItemsForLevel(level);
    if (items.length === 0) return;
    if (!Number.isInteger(concurrency) || concurrency < 1) {
      throw new RangeError('Konkurensi preload harus berupa bilangan bulat positif.');
    }

    let nextIndex = 0;
    const workerCount = Math.min(concurrency, items.length);
    await Promise.all(Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const item = items[nextIndex++]!;
        try {
          await this.getImageBuffer(item);
        } catch (error) {
          logger.warn(
            { err: error, level, itemId: item.id },
            'Gagal melakukan preload gambar tebak gambar'
          );
        }
      }
    }));
  }

  /**
   * Memuat gambar dari cache memori, cache disk per level, atau HTTP.
   */
  async getImageBuffer(item: TebakItem): Promise<Buffer> {
    const key = this.imageCacheKey(item);
    const inMemory = this.getMemoryImage(key);
    if (inMemory) return inMemory;

    const pending = this.pendingImages.get(key);
    if (pending) return pending;

    const load = this.loadImage(item, key);
    this.pendingImages.set(key, load);
    try {
      return await load;
    } finally {
      this.pendingImages.delete(key);
    }
  }

  private async loadImage(item: TebakItem, key: string): Promise<Buffer> {
    const levelDir = this.getLevelCacheDir(item.level);
    await fs.mkdir(levelDir, { recursive: true });
    const index = this.getImageIndex(item);
    const diskFile = await this.findDiskImage(index, levelDir);

    if (diskFile) {
      const image = await fs.readFile(diskFile);
      if (image.length > 0 && image.length <= MAX_IMAGE_BYTES) {
        const nowSec = this.now() / 1000;
        await fs.utimes(diskFile, nowSec, nowSec).catch(() => undefined);
        this.rememberImage(key, image);
        return image;
      }
      await fs.unlink(diskFile);
    }

    const url = this.buildImageUrl(item);
    const res = await this.fetchFn(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} saat mengunduh gambar (${this.safeUrlForLog(url)})`);
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      throw new Error(`Content-Type bukan gambar (${contentType || 'kosong'})`);
    }

    const lenHeader = Number(res.headers.get('content-length') || 0);
    if (lenHeader > MAX_IMAGE_BYTES) {
      throw new Error('Ukuran gambar melebihi batas 1.5 MB');
    }

    const image = Buffer.from(await res.arrayBuffer());
    if (image.length === 0 || image.length > MAX_IMAGE_BYTES) {
      throw new Error('Ukuran gambar tidak valid atau melebihi 1.5 MB');
    }

    await this.cacheImageAtomically(levelDir, index, contentType, image);
    this.rememberImage(key, image);
    await this.enforceCacheLimit();
    return image;
  }

  private async enforceCacheLimit(): Promise<void> {
    if (this.maxCacheBytes <= 0) return;

    const files: { path: string; size: number; atimeMs: number }[] = [];
    let totalSize = 0;

    const visit = async (directory: string): Promise<void> => {
      const entries = await fs.readdir(directory, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(directory, entry.name);
        if (entry.isDirectory()) {
          await visit(fullPath);
        } else if (entry.isFile() && !entry.name.endsWith('.tmp')) {
          try {
            const st = await fs.stat(fullPath);
            totalSize += st.size;
            files.push({ path: fullPath, size: st.size, atimeMs: st.atimeMs || st.mtimeMs });
          } catch {
            // Abaikan file yang gagal di-stat
          }
        }
      }
    };
    await visit(this.cacheDir);

    if (totalSize <= this.maxCacheBytes) return;

    files.sort((a, b) => a.atimeMs - b.atimeMs);
    for (const f of files) {
      if (totalSize <= this.maxCacheBytes) break;
      try {
        await fs.unlink(f.path);
        totalSize -= f.size;
      } catch {
        // Abaikan
      }
    }
  }
}
