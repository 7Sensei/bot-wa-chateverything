import { HttpJsonCache, HttpRequestError } from '../utils/http-cache.js';

const EXCHANGE_RATE_URL = 'https://open.er-api.com/v6/latest';
const CACHE_TTL_MS = 30 * 60 * 1000;

export interface ExchangeRate {
  baseCode: string;
  idrRate: number;
  lastUpdateUtc: string;
}

export interface ExchangeRateServiceOptions {
  fetcher?: typeof fetch;
  now?: () => number;
  httpCache?: HttpJsonCache;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseRate(payload: unknown, currency: string): ExchangeRate {
  if (!isRecord(payload)) {
    throw new Error('Respons ExchangeRate-API tidak memiliki format yang dikenali.');
  }
  if (payload.result === 'error') {
    if (payload['error-type'] === 'unsupported-code') {
      throw new Error(`Kode mata uang ${currency} tidak didukung ExchangeRate-API.`);
    }
    throw new Error('ExchangeRate-API menolak permintaan kurs.');
  }
  if (payload.result !== 'success' || !isRecord(payload.rates)) {
    throw new Error('Respons ExchangeRate-API tidak memiliki format kurs yang dikenali.');
  }

  const idrRate = payload.rates.IDR;
  if (
    typeof payload.base_code !== 'string' ||
    typeof idrRate !== 'number' ||
    !Number.isFinite(idrRate) ||
    idrRate <= 0 ||
    typeof payload.time_last_update_utc !== 'string'
  ) {
    throw new Error('Respons ExchangeRate-API tidak memiliki kurs IDR yang valid.');
  }

  return {
    baseCode: payload.base_code,
    idrRate,
    lastUpdateUtc: payload.time_last_update_utc,
  };
}

export class ExchangeRateService {
  private readonly httpCache: HttpJsonCache;

  constructor({ fetcher = fetch, now = Date.now, httpCache }: ExchangeRateServiceOptions = {}) {
    this.httpCache = httpCache ?? new HttpJsonCache({ fetcher, now });
  }

  async getRate(currencyInput: string): Promise<ExchangeRate> {
    const currency = currencyInput.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) {
      throw new Error('Kode mata uang harus terdiri dari tiga huruf, misalnya USD.');
    }

    return this.httpCache.getOrLoad(`rate:${currency}`, CACHE_TTL_MS, async () => {
      let payload: unknown;
      try {
        payload = await this.httpCache.getJson(
          `${EXCHANGE_RATE_URL}/${encodeURIComponent(currency)}`
        );
      } catch (error) {
        if (error instanceof HttpRequestError && error.status === 429) {
          throw new Error('ExchangeRate-API membatasi permintaan. Coba lagi nanti.', { cause: error });
        }
        if (error instanceof HttpRequestError && error.status !== undefined) {
          throw new Error(`ExchangeRate-API merespons HTTP ${error.status}.`, { cause: error });
        }
        throw error;
      }
      return parseRate(payload, currency);
    });
  }
}

export const exchangeRateService = new ExchangeRateService();
