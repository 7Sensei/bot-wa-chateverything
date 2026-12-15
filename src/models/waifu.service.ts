import { HttpJsonCache } from '../utils/http-cache.js';

const ANILIST_API_URL = 'https://graphql.anilist.co';
const NEKOS_BEST_API_URL = 'https://nekos.best/api/v2/waifu';
const MAX_PAGE = 15;
const PER_PAGE = 25;

const ANILIST_QUERY = `
  query ($page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      characters(sort: FAVOURITES_DESC) {
        id
        name { full native }
        gender
        favourites
        siteUrl
        image { large medium }
        media(sort: POPULARITY_DESC, perPage: 1) {
          nodes { title { romaji english } }
        }
      }
    }
  }
`;

export interface WaifuServiceOptions {
  fetchImpl?: typeof fetch;
  httpCache?: HttpJsonCache;
  timeoutMs?: number;
  randomFn?: () => number;
}

export interface WaifuCharacter {
  name: string;
  nativeName: string | null;
  animeTitle: string | null;
  imageUrl: string;
  sourceUrl: string;
  favorites: number | null;
  isFallback: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function randomUnit(randomFn: () => number): number {
  const value = randomFn();
  if (!Number.isFinite(value)) throw new Error('Sumber angka acak tidak valid.');
  return Math.min(0.9999999999999999, Math.max(0, value));
}

function validImageUrl(value: unknown): string | null {
  const imageUrl = nonEmptyString(value);
  if (!imageUrl || /default\.jpg(?:[?#]|$)/i.test(imageUrl)) return null;
  try {
    const url = new URL(imageUrl);
    return url.protocol === 'https:' || url.protocol === 'http:' ? imageUrl : null;
  } catch {
    return null;
  }
}

function parseAnimeTitle(value: unknown): string | null {
  if (!isRecord(value) || !Array.isArray(value.nodes)) return null;
  const firstNode = value.nodes[0];
  if (!isRecord(firstNode) || !isRecord(firstNode.title)) return null;
  return nonEmptyString(firstNode.title.english) ?? nonEmptyString(firstNode.title.romaji);
}

function parseAniListCharacter(value: unknown): WaifuCharacter | null {
  if (!isRecord(value) || value.gender !== 'Female' || !isRecord(value.name)) return null;
  const name = nonEmptyString(value.name.full);
  const imageUrl = isRecord(value.image)
    ? validImageUrl(value.image.large) ?? validImageUrl(value.image.medium)
    : null;
  if (!name || !imageUrl) return null;

  const id = Number.isSafeInteger(value.id) && (value.id as number) > 0
    ? value.id as number
    : null;
  const sourceUrl = nonEmptyString(value.siteUrl) ??
    (id === null ? null : `https://anilist.co/character/${id}`);
  if (!sourceUrl) return null;

  return {
    name,
    nativeName: nonEmptyString(value.name.native),
    animeTitle: parseAnimeTitle(value.media),
    imageUrl,
    sourceUrl,
    favorites: typeof value.favourites === 'number' && Number.isFinite(value.favourites)
      ? Math.max(0, Math.floor(value.favourites))
      : null,
    isFallback: false,
  };
}

function parseAniListCharacters(payload: unknown): unknown[] {
  if (!isRecord(payload) || !isRecord(payload.data) ||
    !isRecord(payload.data.Page) || !Array.isArray(payload.data.Page.characters)) {
    throw new Error('Respons karakter AniList tidak memiliki format yang dikenali.');
  }
  return payload.data.Page.characters;
}

function parseNekosBestCharacter(payload: unknown): WaifuCharacter {
  if (!isRecord(payload) || !Array.isArray(payload.results) || !isRecord(payload.results[0])) {
    throw new Error('Respons waifu Nekos.best tidak memiliki format yang dikenali.');
  }
  const result = payload.results[0];
  const imageUrl = validImageUrl(result.url);
  if (!imageUrl) throw new Error('Nekos.best tidak memberikan gambar waifu yang valid.');

  const sourceUrl = nonEmptyString(result.source_url) ?? imageUrl;
  return {
    name: nonEmptyString(result.artist_name) ?? 'Waifu Misterius',
    nativeName: null,
    animeTitle: null,
    imageUrl,
    sourceUrl,
    favorites: null,
    isFallback: true,
  };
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
      throw new RangeError('Batas waktu permintaan waifu harus berupa angka positif.');
    }
  }

  async getRandomWaifu(): Promise<WaifuCharacter> {
    try {
      const page = 1 + Math.floor(randomUnit(this.randomFn) * MAX_PAGE);
      const payload = await this.httpCache.postJson<unknown>(
        ANILIST_API_URL,
        {
          query: ANILIST_QUERY,
          variables: { page, perPage: PER_PAGE },
        },
        { timeoutMs: this.timeoutMs }
      );
      const candidates = parseAniListCharacters(payload)
        .map(parseAniListCharacter)
        .filter((character): character is WaifuCharacter => character !== null);
      if (candidates.length > 0) {
        return candidates[Math.floor(randomUnit(this.randomFn) * candidates.length)]!;
      }
    } catch {
      return this.getFallbackWaifu();
    }

    return this.getFallbackWaifu();
  }

  private async getFallbackWaifu(): Promise<WaifuCharacter> {
    const payload = await this.httpCache.getJson<unknown>(
      NEKOS_BEST_API_URL,
      { timeoutMs: this.timeoutMs }
    );
    return parseNekosBestCharacter(payload);
  }
}
