import { HttpJsonCache, HttpRequestError } from '../utils/http-cache.js';

const COINPAPRIKA_BASE_URL = 'https://api.coinpaprika.com/v1';
const CACHE_TTL_MS = 2 * 60 * 1000;

const KNOWN_CURRENCY_IDS: Readonly<Record<string, string>> = {
  BTC: 'btc-bitcoin',
  ETH: 'eth-ethereum',
  SOL: 'sol-solana',
  BNB: 'bnb-binance-coin',
  XRP: 'xrp-ripple',
  DOGE: 'doge-dogecoin',
  ADA: 'ada-cardano',
  TON: 'ton-toncoin',
  SUI: 'sui-sui',
  TRX: 'trx-tron',
  USDT: 'usdt-tether',
  USDC: 'usdc-usd-coin',
  IDR: 'idr-indonesian-rupiah',
  USD: 'usd-us-dollars',
};

export interface CryptoTickerPrice {
  name: string;
  symbol: string;
  usdPrice: number;
  idrPrice: number;
  percentChange24h: number | null;
  lastUpdated: string;
}

export interface CryptoServiceOptions {
  fetcher?: typeof fetch;
  now?: () => number;
  httpCache?: HttpJsonCache;
}

export type CryptoServiceErrorCode = 'rate-limit' | 'not-found';

export class CryptoServiceError extends Error {
  constructor(
    readonly code: CryptoServiceErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'CryptoServiceError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeSymbol(input: string): string {
  const symbol = input.trim().toUpperCase();
  if (!/^[A-Z0-9]{1,15}$/.test(symbol)) {
    throw new Error('Simbol aset tidak valid. Gunakan simbol seperti BTC atau ETH.');
  }
  return symbol;
}

export class CryptoService {
  private readonly httpCache: HttpJsonCache;

  constructor({ fetcher = fetch, now = Date.now, httpCache }: CryptoServiceOptions = {}) {
    this.httpCache = httpCache ?? new HttpJsonCache({ fetcher, now });
  }

  async getTickerPrice(symbolInput: string): Promise<CryptoTickerPrice> {
    const symbol = normalizeSymbol(symbolInput);
    return this.httpCache.getOrLoad(`ticker:${symbol}`, CACHE_TTL_MS, async () => {
      const coinId = await this.resolveCoinId(symbol);
      const [tickerPayload, idrPayload] = await Promise.all([
        this.requestJson(`${COINPAPRIKA_BASE_URL}/tickers/${encodeURIComponent(coinId)}`, symbol),
        this.requestJson(this.getConverterUrl(coinId, 'idr-indonesian-rupiah', 1), symbol),
      ]);
      const ticker = this.parseTicker(tickerPayload, symbol);
      const idrPrice = this.parseConversion(idrPayload);
      return { ...ticker, idrPrice };
    });
  }

  async convertCrypto(amount: number, fromInput: string, toInput: string): Promise<number> {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Nominal konversi harus berupa angka lebih besar dari nol.');
    }

    const fromSymbol = normalizeSymbol(fromInput);
    const toSymbol = normalizeSymbol(toInput);
    const cacheKey = `${amount}:${fromSymbol}:${toSymbol}`;
    return this.httpCache.getOrLoad(`conversion:${cacheKey}`, CACHE_TTL_MS, async () => {
      const [fromId, toId] = await Promise.all([
        this.resolveCoinId(fromSymbol),
        this.resolveCoinId(toSymbol),
      ]);
      const payload = await this.requestJson(
        this.getConverterUrl(fromId, toId, amount),
        `${fromSymbol} ke ${toSymbol}`
      );
      return this.parseConversion(payload);
    });
  }

  private async resolveCoinId(symbol: string): Promise<string> {
    const knownId = Object.hasOwn(KNOWN_CURRENCY_IDS, symbol)
      ? KNOWN_CURRENCY_IDS[symbol]
      : undefined;
    if (knownId) return knownId;

    return this.httpCache.getOrLoad(`coin-id:${symbol}`, Number.POSITIVE_INFINITY, async () => {
      const url = new URL(`${COINPAPRIKA_BASE_URL}/search`);
      url.searchParams.set('q', symbol);
      url.searchParams.set('c', 'currencies');
      url.searchParams.set('limit', '5');
      const payload = await this.requestJson(url.toString(), symbol);
      if (!isRecord(payload) || !Array.isArray(payload.currencies)) {
        throw new Error('Respons pencarian CoinPaprika tidak memiliki format yang dikenali.');
      }

      const match = payload.currencies.find((currency: unknown) =>
        isRecord(currency) &&
        typeof currency.symbol === 'string' &&
        currency.symbol.toUpperCase() === symbol &&
        typeof currency.id === 'string' &&
        currency.id.length > 0
      );
      if (!isRecord(match) || typeof match.id !== 'string') {
        throw new CryptoServiceError(
          'not-found',
          `Aset dengan simbol ${symbol} tidak ditemukan di CoinPaprika.`
        );
      }
      return match.id;
    });
  }

  private async requestJson(url: string, asset: string): Promise<unknown> {
    try {
      return await this.httpCache.getJson(url);
    } catch (error) {
      if (error instanceof HttpRequestError && error.status === 429) {
        throw new CryptoServiceError(
          'rate-limit',
          'CoinPaprika membatasi permintaan. Coba lagi beberapa saat lagi.'
        );
      }
      if (error instanceof HttpRequestError && error.status === 404) {
        throw new CryptoServiceError(
          'not-found',
          `Aset ${asset} tidak ditemukan di CoinPaprika.`
        );
      }
      if (error instanceof HttpRequestError && error.status !== undefined) {
        throw new Error(`CoinPaprika merespons HTTP ${error.status}.`, { cause: error });
      }
      throw error;
    }
  }

  private getConverterUrl(baseId: string, quoteId: string, amount: number): string {
    const url = new URL(`${COINPAPRIKA_BASE_URL}/price-converter`);
    url.searchParams.set('base_currency_id', baseId);
    url.searchParams.set('quote_currency_id', quoteId);
    url.searchParams.set('amount', String(amount));
    return url.toString();
  }

  private parseTicker(payload: unknown, symbol: string): Omit<CryptoTickerPrice, 'idrPrice'> {
    if (!isRecord(payload) || !isRecord(payload.quotes) || !isRecord(payload.quotes.USD)) {
      throw new Error('Respons ticker CoinPaprika tidak memiliki format yang dikenali.');
    }
    const quote = payload.quotes.USD;
    const percentChange = quote.percent_change_24h;
    if (
      typeof payload.name !== 'string' ||
      typeof payload.symbol !== 'string' ||
      typeof quote.price !== 'number' ||
      !Number.isFinite(quote.price) ||
      quote.price <= 0 ||
      (typeof percentChange !== 'number' && percentChange !== null) ||
      (typeof percentChange === 'number' && !Number.isFinite(percentChange)) ||
      typeof payload.last_updated !== 'string' ||
      payload.last_updated.length === 0
    ) {
      throw new Error(`Respons ticker CoinPaprika untuk ${symbol} tidak lengkap.`);
    }

    return {
      name: payload.name,
      symbol: payload.symbol,
      usdPrice: quote.price,
      percentChange24h: percentChange,
      lastUpdated: payload.last_updated,
    };
  }

  private parseConversion(payload: unknown): number {
    if (!isRecord(payload) || typeof payload.price !== 'number' ||
      !Number.isFinite(payload.price) || payload.price <= 0) {
      throw new Error('Respons konversi CoinPaprika tidak memiliki nilai yang valid.');
    }
    return payload.price;
  }

}

export const cryptoService = new CryptoService();
