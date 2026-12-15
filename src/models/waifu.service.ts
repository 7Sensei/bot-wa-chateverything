import { HttpJsonCache } from '../utils/http-cache.js';

const API_BASE_URL = 'https://api.jikan.moe/v4';
const TOP_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_TOP_PAGE = 12;
const MAX_RANDOM_ATTEMPTS = 3;
const FEMALE_KEYWORDS = /\b(she|her|hers|girl|woman|female|princess|heroine|daughter|sister|maiden|queen|lady|goddess|witch|maid|idol)\b/gi;
const MALE_KEYWORDS = /\b(he|him|his|boy|man|male|prince|son|brother|king)\b/gi;

export interface WaifuServiceOptions {
  fetchImpl?: typeof fetch;
  httpCache?: HttpJsonCache;
  timeoutMs?: number;
  randomFn?: () => number;
}

export interface WaifuCharacter {
  malId: number;
  name: string;
  nameKanji: string | null;
  imageUrl: string;
  malUrl: string;
  favorites: number;
  aboutSnippet: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function randomUnit(randomFn: () => number): number {
  const value = randomFn();
  if (!Number.isFinite(value)) throw new Error('Sumber angka acak tidak valid.');
  return Math.min(0.9999999999999999, Math.max(0, value));
}

function keywordCount(text: string, expression: RegExp): number {
  return [...text.matchAll(expression)].length;
}

function isPlaceholderImage(imageUrl: string): boolean {
  return /questionmark|apple-touch-icon/i.test(imageUrl);
}

function isPreferredWaifu(about: string): boolean {
  const femaleCount = keywordCount(about, FEMALE_KEYWORDS);
  const maleCount = keywordCount(about, MALE_KEYWORDS);
  return femaleCount > 0 && femaleCount >= maleCount;
}

function cleanAbout(about: string): string {
  return about.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);
}

function parseCharacter(value: unknown): WaifuCharacter | null {
  if (!isRecord(value) || !isRecord(value.images) || !isRecord(value.images.jpg)) return null;
  const image = value.images.jpg;
  const imageUrl = typeof image.large_image_url === 'string' && image.large_image_url.trim()
    ? image.large_image_url.trim()
    : typeof image.image_url === 'string'
      ? image.image_url.trim()
      : '';
  if (!Number.isSafeInteger(value.mal_id) || (value.mal_id as number) <= 0 ||
    typeof value.name !== 'string' || !value.name.trim() ||
    !imageUrl || isPlaceholderImage(imageUrl)) {
    return null;
  }

  const nameKanji = typeof value.name_kanji === 'string' && value.name_kanji.trim()
    ? value.name_kanji.trim()
    : null;
  const about = typeof value.about === 'string' ? value.about : '';
  const favorites = typeof value.favorites === 'number' && Number.isFinite(value.favorites)
    ? Math.max(0, Math.floor(value.favorites))
    : 0;
  const malId = value.mal_id as number;

  return {
    malId,
    name: value.name.trim(),
    nameKanji,
    imageUrl,
    malUrl: `https://myanimelist.net/character/${malId}`,
    favorites,
    aboutSnippet: cleanAbout(about),
  };
}

function parseTopCharacters(payload: unknown): unknown[] {
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error('Respons daftar karakter Jikan tidak memiliki format yang dikenali.');
  }
  return payload.data;
}

function parseRandomCharacter(payload: unknown): unknown {
  if (!isRecord(payload) || !isRecord(payload.data)) {
    throw new Error('Respons karakter acak Jikan tidak memiliki format yang dikenali.');
  }
  return payload.data;
}

export class WaifuService {
  private readonly httpCache: HttpJsonCache;
  private readonly timeoutMs: number;
  private readonly randomFn: () => number;

  constructor(options: WaifuServiceOptions = {}) {
    const fetchImpl = options.fetchImpl ?? fetch;
    this.httpCache = options.httpCache ?? new HttpJsonCache({ fetcher: fetchImpl });
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.randomFn = options.randomFn ?? Math.random;
    if (!Number.isFinite(this.timeoutMs) || this.timeoutMs <= 0) {
      throw new RangeError('Batas waktu permintaan Jikan harus berupa angka positif.');
    }
  }

  async getRandomWaifu(): Promise<WaifuCharacter> {
    const page = 1 + Math.floor(randomUnit(this.randomFn) * MAX_TOP_PAGE);
    const url = `${API_BASE_URL}/top/characters?page=${page}&limit=25`;
    const payload = await this.httpCache.getJson<unknown>(url, {
      ttlMs: TOP_CACHE_TTL_MS,
      timeoutMs: this.timeoutMs,
    });
    const candidates = parseTopCharacters(payload)
      .map((value) => {
        const character = parseCharacter(value);
        if (!character || !isRecord(value) ||
          typeof value.about !== 'string' || !isPreferredWaifu(value.about)) {
          return null;
        }
        return character;
      })
      .filter((character): character is WaifuCharacter => character !== null);

    if (candidates.length > 0) {
      return candidates[Math.floor(randomUnit(this.randomFn) * candidates.length)]!;
    }
    return this.getRandomCharacterFallback();
  }

  private async getRandomCharacterFallback(): Promise<WaifuCharacter> {
    for (let attempt = 0; attempt < MAX_RANDOM_ATTEMPTS; attempt++) {
      const payload = await this.httpCache.getJson<unknown>(
        `${API_BASE_URL}/random/characters`,
        { timeoutMs: this.timeoutMs, skipCache: true }
      );
      const data = parseRandomCharacter(payload);
      const character = parseCharacter(data);
      if (character && isRecord(data) && typeof data.about === 'string' &&
        isPreferredWaifu(data.about)) {
        return character;
      }
    }
    throw new Error(
      `Jikan tidak memberikan karakter waifu dengan gambar profil yang tersedia setelah ${MAX_RANDOM_ATTEMPTS} percobaan.`
    );
  }
}
