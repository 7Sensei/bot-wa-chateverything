const API_BASE_URL = 'https://refnusa.dev/v1';
const FOOD_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const PUBLIC_PRICE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;

const RUPIAH_FORMATTER = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export type MarketType = 'tradisional' | 'modern';
export type HetCommodity = 'beras_medium' | 'beras_premium' | 'lpg_3kg';
export type FuelCode = 'kerosene' | 'gas_oil' | 'ron90';
export type OjolZoneCode = 'zona_1' | 'zona_2' | 'zona_3';

export interface FoodCommodityItem {
  code: string;
  nameId: string;
  nameEn: string;
  unit: string;
  markets: MarketType[];
}

export interface FoodCommodity {
  code: string;
  nameId: string;
  nameEn: string;
  unit: string;
  markets: MarketType[];
  items: FoodCommodityItem[];
}

export interface FoodPrice {
  provinceCode: string;
  provinceName: string;
  commodity: string;
  market: MarketType;
  period: string;
  observedOn: string;
  priceIdrPerKg: number;
  unit: string;
}

export interface NationalFoodPrice {
  commodity: string;
  market: MarketType;
  priceIdrPerKg: number;
  observedOn: string;
}

export interface LatestFoodPrices {
  source: string;
  sourceInstrument: string;
  sourceUrl: string;
  unit: string;
  priceType: string;
  market: MarketType | null;
  observedOnMax: string;
  national: NationalFoodPrice[];
  prices: FoodPrice[];
}

export interface PublicProvince {
  code: string;
  name: string;
}

export interface HetPrice {
  hetCode: string;
  commodity: HetCommodity;
  region: string;
  unit: string;
  amountIdr: number;
  location: string;
  note: string | null;
  sourceInstrument: string;
  effectiveDate: string;
  sourceUrl: string;
}

export interface FuelPrice {
  fuelCode: FuelCode;
  fuelName: string;
  category: string;
  priceIdrPerLitre: number;
  taxesIncluded: string;
  note: string;
  sourceInstrument: string;
  effectiveDate: string;
  sourceUrl: string;
}

export interface OjolTariff {
  zoneCode: OjolZoneCode;
  zone: string;
  regions: string;
  perKmLowerIdr: number;
  perKmUpperIdr: number;
  minFareLowerIdr: number;
  minFareUpperIdr: number;
  minFareCoversKm: number;
  location: string;
  note: string | null;
  sourceInstrument: string;
  effectiveDate: string;
  sourceUrl: string;
}

export interface LatestFoodPricesOptions {
  commodity?: string;
  provinceQuery?: string;
  market?: MarketType;
}

export interface HetPricesOptions {
  commodity?: HetCommodity;
  region?: string;
}

export interface PublicPriceServiceOptions {
  fetcher?: typeof fetch;
  now?: () => number;
}

export type PublicPriceErrorCode =
  | 'bad-request'
  | 'not-found'
  | 'rate-limited'
  | 'server-error'
  | 'network-error'
  | 'invalid-response'
  | 'province-not-found';

export class PublicPriceServiceError extends Error {
  constructor(
    readonly code: PublicPriceErrorCode,
    message: string,
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = 'PublicPriceServiceError';
  }
}

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

const PROVINCE_ALIASES: Record<string, string> = {
  sumut: 'sumatera utara',
  sumbar: 'sumatera barat',
  sumsel: 'sumatera selatan',
  sumselt: 'sumatera selatan',
  babel: 'kepulauan bangka belitung',
  kepbabel: 'kepulauan bangka belitung',
  kepri: 'kepulauan riau',
  dki: 'jakarta',
  jabar: 'jawa barat',
  jateng: 'jawa tengah',
  jatim: 'jawa timur',
  diy: 'yogyakarta',
  jogja: 'yogyakarta',
  ntb: 'nusa tenggara barat',
  ntt: 'nusa tenggara timur',
  kalbar: 'kalimantan barat',
  kalteng: 'kalimantan tengah',
  kalsel: 'kalimantan selatan',
  kaltim: 'kalimantan timur',
  kaltara: 'kalimantan utara',
  sulut: 'sulawesi utara',
  sulteng: 'sulawesi tengah',
  sulsel: 'sulawesi selatan',
  sultra: 'sulawesi tenggara',
  sulbar: 'sulawesi barat',
  malut: 'maluku utara',
  pabar: 'papua barat',
  papbar: 'papua barat',
  papsel: 'papua selatan',
  paput: 'papua tengah',
  papeg: 'papua pegunungan',
  papbaratdaya: 'papua barat daya',
};

const COMMODITY_ALIASES: Record<string, string> = {
  beras: 'beras',
  'beras bawah 1': 'beras_bawah_1',
  'beras bawah 2': 'beras_bawah_2',
  'beras medium': 'beras_medium_1',
  'beras medium 1': 'beras_medium_1',
  'beras medium 2': 'beras_medium_2',
  'beras premium': 'beras_super_1',
  'beras super 1': 'beras_super_1',
  'beras super 2': 'beras_super_2',
  'daging ayam': 'daging_ayam',
  ayam: 'daging_ayam',
  'daging ayam ras': 'daging_ayam_ras',
  'ayam ras': 'daging_ayam_ras',
  'daging sapi': 'daging_sapi',
  sapi: 'daging_sapi',
  'daging sapi 1': 'daging_sapi_1',
  'daging sapi 2': 'daging_sapi_2',
  'telur ayam': 'telur_ayam',
  telur: 'telur_ayam',
  'telur ayam ras': 'telur_ayam_ras',
  'bawang merah': 'bawang_merah',
  'bawang merah sedang': 'bawang_merah_sedang',
  'bawang putih': 'bawang_putih',
  'bawang putih sedang': 'bawang_putih_sedang',
  'cabai merah': 'cabai_merah',
  'cabe merah': 'cabai_merah',
  'cabai merah besar': 'cabai_merah_besar',
  'cabai merah keriting': 'cabai_merah_keriting',
  'cabe merah besar': 'cabai_merah_besar',
  'cabe merah keriting': 'cabai_merah_keriting',
  'cabai rawit': 'cabai_rawit',
  'cabe rawit': 'cabai_rawit',
  'cabai rawit hijau': 'cabai_rawit_hijau',
  'cabai rawit merah': 'cabai_rawit_merah',
  'cabe rawit hijau': 'cabai_rawit_hijau',
  'cabe rawit merah': 'cabai_rawit_merah',
  'minyak goreng': 'minyak_goreng',
  'minyak goreng curah': 'minyak_goreng_curah',
  'minyak goreng kemasan 1': 'minyak_goreng_kemasan_1',
  'minyak goreng kemasan 2': 'minyak_goreng_kemasan_2',
  'gula pasir': 'gula_pasir',
  gula: 'gula_pasir',
  'gula pasir premium': 'gula_pasir_premium',
  'gula pasir lokal': 'gula_pasir_lokal',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

function numberValue(value: unknown): number | null {
  const parsed = Number(value);
  return value !== undefined && value !== null && Number.isFinite(parsed) ? parsed : null;
}

function normalizeText(value: string): string {
  return value.toLocaleLowerCase('id-ID')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\bdaerah khusus ibukota\b/g, ' ')
    .replace(/\bdaerah istimewa\b/g, ' ')
    .replace(/\bprovinsi\b|\bprov\.\b|\bprov\b/g, ' ')
    .replace(/^di\s+(?=yogyakarta\b)/, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function normalizeProvinceQuery(value: string): string {
  const key = normalizeText(value).replace(/\s+/g, '');
  return normalizeText(PROVINCE_ALIASES[key] || value);
}

function normalizeCommodityQuery(value: string): string {
  return normalizeText(value.replace(/_/g, ' '));
}

function requiredString(record: Record<string, unknown>, key: string, context: string): string {
  const value = stringValue(record[key]);
  if (!value) {
    throw new PublicPriceServiceError('invalid-response', `Data ${context} Refnusa tidak memiliki field ${key}.`);
  }
  return value;
}

function requiredNumber(record: Record<string, unknown>, key: string, context: string): number {
  const value = numberValue(record[key]);
  if (value === null) {
    throw new PublicPriceServiceError('invalid-response', `Data ${context} Refnusa memiliki nilai ${key} yang tidak valid.`);
  }
  return value;
}

function validateMarket(value: unknown): value is MarketType {
  return value === 'tradisional' || value === 'modern';
}

function parseCommodityItem(value: unknown): FoodCommodityItem {
  if (!isRecord(value) || !Array.isArray(value.markets)) {
    throw new PublicPriceServiceError('invalid-response', 'Daftar item komoditas pangan Refnusa tidak valid.');
  }
  const markets = value.markets.filter(validateMarket);
  if (markets.length !== value.markets.length) {
    throw new PublicPriceServiceError('invalid-response', 'Daftar pasar item komoditas pangan Refnusa tidak valid.');
  }
  return {
    code: requiredString(value, 'code', 'item komoditas'),
    nameId: requiredString(value, 'name_id', 'item komoditas'),
    nameEn: requiredString(value, 'name_en', 'item komoditas'),
    unit: requiredString(value, 'unit', 'item komoditas'),
    markets,
  };
}

function parseCommodity(value: unknown): FoodCommodity {
  if (!isRecord(value) || !Array.isArray(value.markets) || !Array.isArray(value.items)) {
    throw new PublicPriceServiceError('invalid-response', 'Data kelompok komoditas pangan Refnusa tidak valid.');
  }
  const markets = value.markets.filter(validateMarket);
  if (markets.length !== value.markets.length) {
    throw new PublicPriceServiceError('invalid-response', 'Daftar pasar komoditas pangan Refnusa tidak valid.');
  }
  return {
    code: requiredString(value, 'code', 'kelompok komoditas'),
    nameId: requiredString(value, 'name_id', 'kelompok komoditas'),
    nameEn: requiredString(value, 'name_en', 'kelompok komoditas'),
    unit: requiredString(value, 'unit', 'kelompok komoditas'),
    markets,
    items: value.items.map(parseCommodityItem),
  };
}

function parseFoodPrice(value: unknown): FoodPrice {
  if (!isRecord(value) || !validateMarket(value.market)) {
    throw new PublicPriceServiceError('invalid-response', 'Data harga pangan Refnusa tidak valid.');
  }
  const provinceCode = requiredString(value, 'province_code', 'harga pangan');
  if (!/^\d{2}$/.test(provinceCode)) {
    throw new PublicPriceServiceError('invalid-response', 'Kode provinsi harga pangan Refnusa tidak valid.');
  }
  return {
    provinceCode,
    provinceName: requiredString(value, 'province_name', 'harga pangan'),
    commodity: requiredString(value, 'commodity', 'harga pangan'),
    market: value.market,
    period: requiredString(value, 'period', 'harga pangan'),
    observedOn: requiredString(value, 'observed_on', 'harga pangan'),
    priceIdrPerKg: requiredNumber(value, 'price_idr_per_kg', 'harga pangan'),
    unit: requiredString(value, 'unit', 'harga pangan'),
  };
}

function parseNationalPrice(value: unknown): NationalFoodPrice {
  if (!isRecord(value) || !validateMarket(value.market)) {
    throw new PublicPriceServiceError('invalid-response', 'Ringkasan harga pangan nasional Refnusa tidak valid.');
  }
  return {
    commodity: requiredString(value, 'commodity', 'harga nasional'),
    market: value.market,
    priceIdrPerKg: requiredNumber(value, 'price_idr_per_kg', 'harga nasional'),
    observedOn: requiredString(value, 'observed_on', 'harga nasional'),
  };
}

function parseHetPrice(value: unknown): HetPrice {
  if (!isRecord(value)) {
    throw new PublicPriceServiceError('invalid-response', 'Data HET Refnusa tidak valid.');
  }
  const commodity = stringValue(value.commodity);
  if (commodity !== 'beras_medium' && commodity !== 'beras_premium' && commodity !== 'lpg_3kg') {
    throw new PublicPriceServiceError('invalid-response', 'Jenis komoditas HET Refnusa tidak dikenali.');
  }
  return {
    hetCode: requiredString(value, 'het_code', 'HET'),
    commodity,
    region: requiredString(value, 'region', 'HET'),
    unit: requiredString(value, 'unit', 'HET'),
    amountIdr: requiredNumber(value, 'amount_idr', 'HET'),
    location: requiredString(value, 'location', 'HET'),
    note: value.note === null ? null : stringValue(value.note) || null,
    sourceInstrument: requiredString(value, 'source_instrument', 'HET'),
    effectiveDate: requiredString(value, 'effective_date', 'HET'),
    sourceUrl: requiredString(value, 'source_url', 'HET'),
  };
}

function parseFuelPrice(value: unknown): FuelPrice {
  if (!isRecord(value)) {
    throw new PublicPriceServiceError('invalid-response', 'Data harga BBM Refnusa tidak valid.');
  }
  const fuelCode = stringValue(value.fuel_code);
  if (fuelCode !== 'kerosene' && fuelCode !== 'gas_oil' && fuelCode !== 'ron90') {
    throw new PublicPriceServiceError('invalid-response', 'Jenis BBM Refnusa tidak dikenali.');
  }
  return {
    fuelCode,
    fuelName: requiredString(value, 'fuel_name', 'BBM'),
    category: requiredString(value, 'category', 'BBM'),
    priceIdrPerLitre: requiredNumber(value, 'price_idr_per_litre', 'BBM'),
    taxesIncluded: requiredString(value, 'taxes_included', 'BBM'),
    note: stringValue(value.note),
    sourceInstrument: requiredString(value, 'source_instrument', 'BBM'),
    effectiveDate: requiredString(value, 'effective_date', 'BBM'),
    sourceUrl: requiredString(value, 'source_url', 'BBM'),
  };
}

function parseOjolTariff(value: unknown): OjolTariff {
  if (!isRecord(value)) {
    throw new PublicPriceServiceError('invalid-response', 'Data tarif ojek online Refnusa tidak valid.');
  }
  const zoneCode = stringValue(value.zone_code);
  if (zoneCode !== 'zona_1' && zoneCode !== 'zona_2' && zoneCode !== 'zona_3') {
    throw new PublicPriceServiceError('invalid-response', 'Kode zona tarif ojek online Refnusa tidak dikenali.');
  }
  return {
    zoneCode,
    zone: requiredString(value, 'zone', 'tarif ojol'),
    regions: requiredString(value, 'regions', 'tarif ojol'),
    perKmLowerIdr: requiredNumber(value, 'per_km_lower_idr', 'tarif ojol'),
    perKmUpperIdr: requiredNumber(value, 'per_km_upper_idr', 'tarif ojol'),
    minFareLowerIdr: requiredNumber(value, 'min_fare_lower_idr', 'tarif ojol'),
    minFareUpperIdr: requiredNumber(value, 'min_fare_upper_idr', 'tarif ojol'),
    minFareCoversKm: requiredNumber(value, 'min_fare_covers_km', 'tarif ojol'),
    location: requiredString(value, 'location', 'tarif ojol'),
    note: value.note === null ? null : stringValue(value.note) || null,
    sourceInstrument: requiredString(value, 'source_instrument', 'tarif ojol'),
    effectiveDate: requiredString(value, 'effective_date', 'tarif ojol'),
    sourceUrl: requiredString(value, 'source_url', 'tarif ojol'),
  };
}

export function resolveFoodCommodityCode(query: string): string | null {
  const normalized = normalizeCommodityQuery(query);
  const directCode = Object.values(COMMODITY_ALIASES).find((code) =>
    normalizeCommodityQuery(code) === normalized
  );
  return COMMODITY_ALIASES[normalized] || directCode || null;
}

export class PublicPriceService {
  private readonly fetcher: typeof fetch;
  private readonly now: () => number;
  private readonly cache = new Map<string, CacheEntry>();
  private readonly pending = new Map<string, Promise<unknown>>();

  constructor(options: PublicPriceServiceOptions = {}) {
    this.fetcher = options.fetcher || fetch;
    this.now = options.now || Date.now;
  }

  formatRupiah(amountIdr: number): string {
    return RUPIAH_FORMATTER.format(amountIdr);
  }

  async getFoodCommodities(): Promise<FoodCommodity[]> {
    const payload = await this.getJson(`${API_BASE_URL}/food-prices/commodities`);
    if (!isRecord(payload) || !Array.isArray(payload.commodities)) {
      throw new PublicPriceServiceError('invalid-response', 'Format katalog komoditas pangan Refnusa tidak dikenali.');
    }
    return payload.commodities.map(parseCommodity);
  }

  async findProvince(provinceQuery: string): Promise<PublicProvince | null> {
    const query = normalizeProvinceQuery(provinceQuery);
    if (!query) return null;
    if (/^\d{2}$/.test(query)) {
      return (await this.getProvinces()).find((province) => province.code === query) || null;
    }
    const provinces = await this.getProvinces();
    const exact = provinces.find((province) => normalizeText(province.name) === query);
    if (exact) return exact;
    const partialMatches = provinces.filter((province) =>
      query.length >= 4 && normalizeText(province.name).includes(query)
    );
    return partialMatches.length === 1 ? partialMatches[0]! : null;
  }

  async getLatestFoodPrices(options: LatestFoodPricesOptions = {}): Promise<LatestFoodPrices> {
    if (options.market && !validateMarket(options.market)) {
      throw new PublicPriceServiceError('bad-request', 'Pasar harus berupa tradisional atau modern.');
    }
    const url = new URL(`${API_BASE_URL}/food-prices/latest`);
    if (options.commodity) {
      const code = resolveFoodCommodityCode(options.commodity);
      if (!code) throw new PublicPriceServiceError('bad-request', `Komoditas "${options.commodity}" tidak dikenali.`);
      url.searchParams.set('commodity', code);
    }
    if (options.provinceQuery) {
      const province = await this.findProvince(options.provinceQuery);
      if (!province) {
        throw new PublicPriceServiceError('province-not-found', `Provinsi "${options.provinceQuery}" tidak ditemukan.`);
      }
      url.searchParams.set('province_code', province.code);
    }
    if (options.market) url.searchParams.set('market', options.market);

    const payload = await this.getJson(url.toString());
    if (!isRecord(payload) || !Array.isArray(payload.prices) || !Array.isArray(payload.national)) {
      throw new PublicPriceServiceError('invalid-response', 'Format harga pangan terbaru Refnusa tidak dikenali.');
    }
    const source = requiredString(payload, 'source', 'harga pangan');
    if (payload.market !== null && !validateMarket(payload.market)) {
      throw new PublicPriceServiceError('invalid-response', 'Jenis pasar harga pangan Refnusa tidak valid.');
    }
    const market = payload.market === null ? null : payload.market;
    return {
      source,
      sourceInstrument: stringValue(payload.source_instrument),
      sourceUrl: stringValue(payload.source_url),
      unit: stringValue(payload.unit),
      priceType: stringValue(payload.price_type),
      market,
      observedOnMax: stringValue(payload.observed_on_max),
      national: payload.national.map(parseNationalPrice),
      prices: payload.prices.map(parseFoodPrice),
    };
  }

  async getHetPrices(options: HetPricesOptions = {}): Promise<HetPrice[]> {
    const payload = await this.getJson(`${API_BASE_URL}/het-prices`);
    if (!isRecord(payload) || !Array.isArray(payload.prices)) {
      throw new PublicPriceServiceError('invalid-response', 'Format daftar HET Refnusa tidak dikenali.');
    }
    let prices = payload.prices.map(parseHetPrice);
    if (options.commodity) prices = prices.filter((price) => price.commodity === options.commodity);
    if (options.region) {
      const province = await this.findProvince(options.region);
      const normalizedQuery = normalizeText(options.region);
      const regionQuery = province ? normalizeText(province.name) : normalizedQuery;
      prices = prices.filter((price) => {
        const normalizedRegion = normalizeText(price.region);
        const regionalPrefix = ['jawa', 'kalimantan', 'sulawesi', 'maluku', 'papua']
          .find((prefix) => regionQuery.startsWith(prefix));
        return normalizedRegion.includes(regionQuery) ||
          (regionalPrefix !== undefined && normalizedRegion.includes(regionalPrefix)) ||
          (regionQuery.includes('jakarta') && normalizedRegion.includes('jawa'));
      });
    }
    return prices;
  }

  async getFuelPrices(fuel?: FuelCode): Promise<FuelPrice[]> {
    const payload = await this.getJson(`${API_BASE_URL}/fuel-prices`);
    if (!isRecord(payload) || !Array.isArray(payload.fuel_prices)) {
      throw new PublicPriceServiceError('invalid-response', 'Format daftar harga BBM Refnusa tidak dikenali.');
    }
    const prices = payload.fuel_prices.map(parseFuelPrice);
    return fuel ? prices.filter((price) => price.fuelCode === fuel) : prices;
  }

  async getOjolTariffs(zoneCode?: OjolZoneCode): Promise<OjolTariff[]> {
    const payload = await this.getJson(`${API_BASE_URL}/ojol-tariffs`);
    if (!isRecord(payload) || !Array.isArray(payload.zones)) {
      throw new PublicPriceServiceError('invalid-response', 'Format daftar tarif ojek online Refnusa tidak dikenali.');
    }
    const zones = payload.zones.map(parseOjolTariff);
    return zoneCode ? zones.filter((zone) => zone.zoneCode === zoneCode) : zones;
  }

  private async getProvinces(): Promise<PublicProvince[]> {
    const payload = await this.getJson(`${API_BASE_URL}/wilayah`);
    if (!isRecord(payload) || !Array.isArray(payload.items)) {
      throw new PublicPriceServiceError('invalid-response', 'Format daftar provinsi Refnusa tidak dikenali.');
    }
    if (payload.items.some((item) => !isRecord(item) || item.level !== 'provinsi')) {
      throw new PublicPriceServiceError('invalid-response', 'Daftar wilayah Refnusa memuat level selain provinsi.');
    }
    const provinces = payload.items
      .filter((item): item is Record<string, unknown> => isRecord(item))
      .map((item) => ({
        code: requiredString(item, 'code', 'provinsi'),
        name: requiredString(item, 'name', 'provinsi'),
      }));
    if (provinces.some((province) => !/^\d{2}$/.test(province.code))) {
      throw new PublicPriceServiceError('invalid-response', 'Kode provinsi Refnusa tidak valid.');
    }
    return provinces;
  }

  private async getJson(url: string): Promise<unknown> {
    return this.cached(`request:${url}`, async () => {
      let response: Response;
      try {
        response = await this.fetcher(url, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
      } catch (error) {
        throw new PublicPriceServiceError(
          'network-error',
          'Tidak dapat menghubungi Refnusa API. Periksa koneksi lalu coba lagi.',
          { cause: error }
        );
      }
      if (!response.ok) throw this.httpError(response);
      try {
        return await response.json() as unknown;
      } catch (error) {
        throw new PublicPriceServiceError(
          'invalid-response',
          'Respons JSON dari Refnusa API tidak dapat dibaca.',
          { cause: error }
        );
      }
    });
  }

  private httpError(response: Response): PublicPriceServiceError {
    if (response.status === 400) {
      return new PublicPriceServiceError('bad-request', 'Parameter permintaan Refnusa tidak valid (HTTP 400).');
    }
    if (response.status === 404) {
      return new PublicPriceServiceError('not-found', 'Data harga publik tidak ditemukan (HTTP 404).');
    }
    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after');
      const retryInfo = retryAfter && /^\d+$/.test(retryAfter) ? `${retryAfter} detik` : retryAfter;
      return new PublicPriceServiceError(
        'rate-limited',
        `Refnusa API membatasi permintaan (HTTP 429).${retryInfo ? ` Coba lagi setelah ${retryInfo}.` : ' Coba beberapa saat lagi.'}`
      );
    }
    if (response.status >= 500) {
      return new PublicPriceServiceError('server-error', `Server Refnusa sedang bermasalah (HTTP ${response.status}).`);
    }
    return new PublicPriceServiceError('server-error', `Refnusa API merespons HTTP ${response.status}.`);
  }

  private async cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > this.now()) return cached.value as T;
    if (cached) this.cache.delete(key);
    const pending = this.pending.get(key);
    if (pending) return pending as Promise<T>;

    const promise = load()
      .then((value) => {
        const path = new URL(key.slice('request:'.length)).pathname;
        const ttl = path.startsWith('/v1/food-prices/')
          ? FOOD_CACHE_TTL_MS
          : PUBLIC_PRICE_CACHE_TTL_MS;
        this.cache.set(key, { value, expiresAt: this.now() + ttl });
        return value;
      })
      .finally(() => this.pending.delete(key));
    this.pending.set(key, promise);
    return promise;
  }
}

export const publicPriceService = new PublicPriceService();
