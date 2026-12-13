const API_BASE_URL = 'https://refnusa.dev/v1';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;

const RUPIAH_FORMATTER = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export type PassportCategory = 'passport' | 'visa';
export type KbliLevel = 'kategori' | 'golongan_pokok' | 'golongan' | 'subgolongan' | 'kelompok';

export interface PassportFee {
  feeCode: string;
  category: PassportCategory;
  item: string;
  unit: string;
  amountIdr: number;
  location: string;
  sourceInstrument: string;
  effectiveDate: string;
  sourceUrl: string;
}

export interface KbliItem {
  code: string;
  level: KbliLevel;
  parent: string;
  title: string;
  description?: string;
  sourceInstrument?: string;
  effectiveDate?: string;
  sourceUrl?: string;
}

export interface KbliSearchResult {
  kind: 'search';
  total: number;
  returned: number;
  items: KbliItem[];
}

export interface KbliDetailResult {
  kind: 'detail';
  item: KbliItem & { description: string };
  ancestors: KbliItem[];
  children: KbliItem[];
}

export interface PlateValidationResult {
  valid: boolean;
  plate: string;
  prefix: string;
  regionName: string;
  sourceInstrument: string;
  effectiveDate: string;
}

export interface CitizenRefServiceOptions {
  fetcher?: typeof fetch;
  now?: () => number;
}

export type CitizenRefErrorCode =
  | 'bad-request'
  | 'not-found'
  | 'rate-limited'
  | 'server-error'
  | 'network-error'
  | 'invalid-response';

export class CitizenRefServiceError extends Error {
  constructor(
    readonly code: CitizenRefErrorCode,
    message: string,
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = 'CitizenRefServiceError';
  }
}

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

const KBLI_CODE_PATTERN = /^(?:[A-Ua-u]|\d{2,5})$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

function requiredString(record: Record<string, unknown>, key: string, context: string): string {
  const value = stringValue(record[key]);
  if (!value) {
    throw new CitizenRefServiceError('invalid-response', `Data ${context} Refnusa tidak memiliki field ${key}.`);
  }
  return value;
}

function requiredNumber(record: Record<string, unknown>, key: string, context: string): number {
  const value = Number(record[key]);
  if (record[key] === null || record[key] === undefined || !Number.isFinite(value)) {
    throw new CitizenRefServiceError('invalid-response', `Data ${context} Refnusa memiliki nilai ${key} yang tidak valid.`);
  }
  return value;
}

function optionalString(value: unknown): string | undefined {
  const result = stringValue(value);
  return result || undefined;
}

function parseKbliItem(value: unknown, context: string): KbliItem {
  if (!isRecord(value)) {
    throw new CitizenRefServiceError('invalid-response', `Data ${context} KBLI Refnusa tidak valid.`);
  }
  const level = stringValue(value.level);
  if (!['kategori', 'golongan_pokok', 'golongan', 'subgolongan', 'kelompok'].includes(level)) {
    throw new CitizenRefServiceError('invalid-response', `Level data ${context} KBLI Refnusa tidak dikenali.`);
  }
  const description = optionalString(value.description);
  return {
    code: requiredString(value, 'code', context),
    level: level as KbliLevel,
    parent: stringValue(value.parent),
    title: requiredString(value, 'title', context),
    ...(description ? { description } : {}),
    ...(optionalString(value.source_instrument) ? { sourceInstrument: stringValue(value.source_instrument) } : {}),
    ...(optionalString(value.effective_date) ? { effectiveDate: stringValue(value.effective_date) } : {}),
    ...(optionalString(value.source_url) ? { sourceUrl: stringValue(value.source_url) } : {}),
  };
}

function parsePassportFee(value: unknown): PassportFee {
  if (!isRecord(value)) {
    throw new CitizenRefServiceError('invalid-response', 'Data tarif paspor/visa Refnusa tidak valid.');
  }
  const category = stringValue(value.category);
  if (category !== 'passport' && category !== 'visa') {
    throw new CitizenRefServiceError('invalid-response', 'Kategori tarif paspor/visa Refnusa tidak dikenali.');
  }
  return {
    feeCode: requiredString(value, 'fee_code', 'tarif paspor/visa'),
    category,
    item: requiredString(value, 'item', 'tarif paspor/visa'),
    unit: requiredString(value, 'unit', 'tarif paspor/visa'),
    amountIdr: requiredNumber(value, 'amount_idr', 'tarif paspor/visa'),
    location: requiredString(value, 'location', 'tarif paspor/visa'),
    sourceInstrument: requiredString(value, 'source_instrument', 'tarif paspor/visa'),
    effectiveDate: requiredString(value, 'effective_date', 'tarif paspor/visa'),
    sourceUrl: requiredString(value, 'source_url', 'tarif paspor/visa'),
  };
}

export class CitizenRefService {
  private readonly fetcher: typeof fetch;
  private readonly now: () => number;
  private readonly cache = new Map<string, CacheEntry>();
  private readonly pending = new Map<string, Promise<unknown>>();

  constructor(options: CitizenRefServiceOptions = {}) {
    this.fetcher = options.fetcher || fetch;
    this.now = options.now || Date.now;
  }

  formatRupiah(amountIdr: number): string {
    return RUPIAH_FORMATTER.format(amountIdr);
  }

  async validatePlate(plateQuery: string): Promise<PlateValidationResult> {
    const trimmed = plateQuery.trim().toLocaleUpperCase('id-ID');
    if (!trimmed) {
      throw new CitizenRefServiceError('bad-request', 'Masukkan kode atau nomor plat kendaraan.');
    }
    const prefixOnly = /^[A-Z]{1,2}$/.test(trimmed);
    const plateMatch = /^([A-Z]{1,2})\s*(\d{1,4})\s*([A-Z]{1,3})$/.exec(trimmed.replace(/\s+/g, ''));
    if (!prefixOnly && !plateMatch) {
      return {
        valid: false,
        plate: 'Format tidak valid',
        prefix: '',
        regionName: '',
        sourceInstrument: '',
        effectiveDate: '',
      };
    }
    const prefix = prefixOnly ? trimmed : plateMatch![1]!;
    const displayPlate = prefixOnly
      ? `${prefix} (kode wilayah)`
      : `${prefix} ${'*'.repeat(plateMatch![2]!.length)} ${'*'.repeat(plateMatch![3]!.length)}`;
    const url = new URL(`${API_BASE_URL}/validate/plate`);
    // The endpoint only needs the region prefix; never send the user's complete plate.
    url.searchParams.set('plate', `${prefix} 1234 AA`);
    const payload = await this.getJson(url.toString());
    if (!isRecord(payload) || typeof payload.valid !== 'boolean') {
      throw new CitizenRefServiceError('invalid-response', 'Format hasil validasi plat Refnusa tidak dikenali.');
    }
    return {
      valid: payload.valid && (prefixOnly || plateMatch !== null),
      plate: displayPlate,
      prefix,
      regionName: stringValue(payload.region_name),
      sourceInstrument: stringValue(payload.source_instrument),
      effectiveDate: stringValue(payload.effective_date),
    };
  }

  async getPassportFees(category?: PassportCategory): Promise<PassportFee[]> {
    if (category && category !== 'passport' && category !== 'visa') {
      throw new CitizenRefServiceError('bad-request', 'Kategori harus berupa passport atau visa.');
    }
    const url = new URL(`${API_BASE_URL}/passport-fees`);
    if (category) url.searchParams.set('category', category);
    const payload = await this.getJson(url.toString());
    if (!isRecord(payload) || !Array.isArray(payload.fees)) {
      throw new CitizenRefServiceError('invalid-response', 'Format tarif paspor/visa Refnusa tidak dikenali.');
    }
    return payload.fees.map(parsePassportFee);
  }

  async searchKbli(query: string, limit = 10): Promise<KbliSearchResult | KbliDetailResult> {
    const normalized = query.trim();
    if (!normalized) {
      throw new CitizenRefServiceError('bad-request', 'Masukkan kode atau kata kunci KBLI.');
    }
    if (KBLI_CODE_PATTERN.test(normalized)) {
      return this.getKbliDetail(normalized.toUpperCase());
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
      throw new CitizenRefServiceError('bad-request', 'Batas hasil KBLI harus antara 1 dan 200.');
    }
    const url = new URL(`${API_BASE_URL}/kbli`);
    url.searchParams.set('q', normalized);
    url.searchParams.set('limit', String(limit));
    const payload = await this.getJson(url.toString());
    if (!isRecord(payload) || !Array.isArray(payload.items)) {
      throw new CitizenRefServiceError('invalid-response', 'Format hasil pencarian KBLI Refnusa tidak dikenali.');
    }
    return {
      kind: 'search',
      total: requiredNumber(payload, 'total', 'pencarian KBLI'),
      returned: requiredNumber(payload, 'returned', 'pencarian KBLI'),
      items: payload.items.map((item) => parseKbliItem(item, 'hasil pencarian')),
    };
  }

  async getKbliDetail(code: string): Promise<KbliDetailResult> {
    const normalizedCode = code.trim().toUpperCase();
    if (!KBLI_CODE_PATTERN.test(normalizedCode)) {
      throw new CitizenRefServiceError('bad-request', 'Kode KBLI harus berupa huruf A–U atau 2–5 digit.');
    }
    const payload = await this.getJson(`${API_BASE_URL}/kbli/${encodeURIComponent(normalizedCode)}`);
    if (!isRecord(payload) || !isRecord(payload.item) || !Array.isArray(payload.ancestors) || !Array.isArray(payload.children)) {
      throw new CitizenRefServiceError('invalid-response', 'Format detail KBLI Refnusa tidak dikenali.');
    }
    const parsedItem = parseKbliItem(payload.item, 'detail');
    if (!parsedItem.description) {
      throw new CitizenRefServiceError('invalid-response', 'Detail KBLI Refnusa tidak menyertakan deskripsi usaha.');
    }
    return {
      kind: 'detail',
      item: { ...parsedItem, description: parsedItem.description },
      ancestors: payload.ancestors.map((item) => parseKbliItem(item, 'hierarki induk')),
      children: payload.children.map((item) => parseKbliItem(item, 'sub-kode turunan')),
    };
  }

  private async getJson(url: string): Promise<unknown> {
    return this.cached(`request:${url}`, async () => {
      let response: Response;
      try {
        response = await this.fetcher(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
      } catch (error) {
        throw new CitizenRefServiceError(
          'network-error',
          'Tidak dapat menghubungi Refnusa API. Periksa koneksi lalu coba lagi.',
          { cause: error }
        );
      }
      if (!response.ok) throw this.httpError(response);
      try {
        return await response.json() as unknown;
      } catch (error) {
        throw new CitizenRefServiceError(
          'invalid-response',
          'Respons JSON dari Refnusa API tidak dapat dibaca.',
          { cause: error }
        );
      }
    });
  }

  private httpError(response: Response): CitizenRefServiceError {
    if (response.status === 400) {
      return new CitizenRefServiceError('bad-request', 'Parameter permintaan Refnusa tidak valid (HTTP 400).');
    }
    if (response.status === 404) {
      return new CitizenRefServiceError('not-found', 'Data referensi tidak ditemukan (HTTP 404).');
    }
    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after');
      const retryInfo = retryAfter && /^\d+$/.test(retryAfter) ? `${retryAfter} detik` : retryAfter;
      return new CitizenRefServiceError(
        'rate-limited',
        `Refnusa API membatasi permintaan (HTTP 429).${retryInfo ? ` Coba lagi setelah ${retryInfo}.` : ' Coba beberapa saat lagi.'}`
      );
    }
    if (response.status >= 500) {
      return new CitizenRefServiceError('server-error', `Server Refnusa sedang bermasalah (HTTP ${response.status}).`);
    }
    return new CitizenRefServiceError('server-error', `Refnusa API merespons HTTP ${response.status}.`);
  }

  private async cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > this.now()) return cached.value as T;
    if (cached) this.cache.delete(key);
    const pending = this.pending.get(key);
    if (pending) return pending as Promise<T>;

    const promise = load()
      .then((value) => {
        this.cache.set(key, { value, expiresAt: this.now() + CACHE_TTL_MS });
        return value;
      })
      .finally(() => this.pending.delete(key));
    this.pending.set(key, promise);
    return promise;
  }
}

export const citizenRefService = new CitizenRefService();
