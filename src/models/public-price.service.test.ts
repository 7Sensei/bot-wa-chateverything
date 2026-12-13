import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PublicPriceService,
  PublicPriceServiceError,
  type PublicPriceServiceOptions,
} from './public-price.service.js';

function response(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

function serviceWith(
  respond: (url: URL) => Response | Promise<Response>,
  options: Omit<PublicPriceServiceOptions, 'fetcher'> = {}
): { service: PublicPriceService; requests: URL[] } {
  const requests: URL[] = [];
  const fetcher: typeof fetch = async (input) => {
    const url = new URL(String(input));
    requests.push(url);
    return respond(url);
  };
  return { service: new PublicPriceService({ ...options, fetcher }), requests };
}

const foodPrice = (commodity = 'beras', code = '33', province = 'Jawa Tengah') => ({
  province_code: code,
  province_name: province,
  commodity,
  market: 'tradisional',
  period: '2026-12',
  observed_on: '2026-12-11',
  price_idr_per_kg: 15_800,
  unit: 'Rp/kg',
});

const latestBody = {
  source: 'PIHPS Nasional, Bank Indonesia',
  source_instrument: 'PIHPS daily grid',
  source_url: 'https://www.bi.go.id/hargapangan',
  unit: 'Rp/kg',
  price_type: 'province value on observation day',
  market: null,
  observed_on_max: '2026-12-11',
  national: [{
    commodity: 'beras',
    market: 'tradisional',
    price_idr_per_kg: 16_300,
    observed_on: '2026-12-11',
  }],
  prices: [foodPrice()],
};

const provincesBody = {
  items: [
    { code: '32', name: 'Jawa Barat', level: 'provinsi' },
    { code: '33', name: 'Jawa Tengah', level: 'provinsi' },
  ],
};

test('parses the actual food catalog and resolves item aliases with province and market filters', async () => {
  const { service, requests } = serviceWith((url) => {
    if (url.pathname.endsWith('/wilayah')) return response(provincesBody);
    if (url.pathname.endsWith('/food-prices/commodities')) {
      return response({
        commodities: [{
          code: 'beras',
          name_id: 'Beras',
          name_en: 'Rice',
          unit: 'Rp/kg',
          markets: ['tradisional', 'modern'],
          items: [{
            code: 'beras_medium_1',
            name_id: 'Beras Kualitas Medium I',
            name_en: 'Rice, medium quality I',
            unit: 'Rp/kg',
            markets: ['tradisional', 'modern'],
          }],
        }],
      });
    }
    return response(latestBody);
  });

  const catalog = await service.getFoodCommodities();
  assert.equal(catalog[0]?.items[0]?.code, 'beras_medium_1');
  const latest = await service.getLatestFoodPrices({
    commodity: 'beras medium 1',
    provinceQuery: 'jateng',
    market: 'modern',
  });
  assert.equal(latest.prices[0]?.provinceCode, '33');
  const latestUrl = requests.find((url) => url.pathname.endsWith('/food-prices/latest'));
  assert.equal(latestUrl?.searchParams.get('commodity'), 'beras_medium_1');
  assert.equal(latestUrl?.searchParams.get('province_code'), '33');
  assert.equal(latestUrl?.searchParams.get('market'), 'modern');
  assert.equal(requests.filter((url) => url.pathname.endsWith('/wilayah')).length, 1);
});

test('supports filters independently and caches food responses for six hours', async () => {
  let now = 0;
  const { service, requests } = serviceWith((url) =>
    url.pathname.endsWith('/food-prices/latest') ? response(latestBody) : response(provincesBody),
  { now: () => now });
  await service.getLatestFoodPrices({ commodity: 'beras' });
  await service.getLatestFoodPrices({ commodity: 'beras' });
  await service.getLatestFoodPrices({ provinceQuery: 'Jawa Tengah' });
  await service.getLatestFoodPrices();
  assert.equal(requests.filter((url) => url.pathname.endsWith('/food-prices/latest')).length, 3);
  now += 6 * 60 * 60 * 1000;
  await service.getLatestFoodPrices({ commodity: 'beras' });
  assert.equal(requests.filter((url) => url.pathname.endsWith('/food-prices/latest')).length, 4);
});

test('parses and filters HET, fuel, and ojol payloads locally using actual endpoint shapes', async () => {
  const het = {
    prices: [
      {
        het_code: 'beras_medium_jawa',
        commodity: 'beras_medium',
        region: 'Jawa, Lampung dan Sumatera Selatan',
        unit: 'IDR per kg',
        amount_idr: 13_500,
        location: 'Lampiran wilayah 1',
        note: null,
        source_instrument: 'Keputusan Bapanas Nomor 299 Tahun 2025',
        effective_date: '2025-08-22',
        source_url: 'https://example.test/het.pdf',
      },
      {
        het_code: 'lpg_3kg_jawa_timur',
        commodity: 'lpg_3kg',
        region: 'Jawa Timur',
        unit: 'IDR per tabung 3 kg',
        amount_idr: 18_000,
        location: 'Diktum KESATU',
        note: 'HET at the pangkalan',
        source_instrument: 'Keputusan Gubernur Jawa Timur',
        effective_date: '2024-12-24',
        source_url: 'https://example.test/lpg.pdf',
      },
    ],
  };
  const { service, requests } = serviceWith((url) => {
    if (url.pathname.endsWith('/wilayah')) return response(provincesBody);
    if (url.pathname.endsWith('/het-prices')) return response(het);
    if (url.pathname.endsWith('/fuel-prices')) {
      return response({
        fuel_prices: [{
          fuel_code: 'ron90',
          fuel_name: 'Bensin RON 90',
          category: 'bbm_khusus_penugasan',
          price_idr_per_litre: 10_000,
          taxes_included: 'PPN and PBBKB',
          note: 'Pertalite grade',
          source_instrument: 'Kepmen ESDM Nomor 218',
          effective_date: '2022-09-03',
          source_url: 'https://example.test/bbm',
        }],
      });
    }
    return response({
      zones: [{
        zone_code: 'zona_2',
        zone: 'II',
        regions: 'Jakarta, Bogor, Depok, Tangerang, dan Bekasi',
        per_km_lower_idr: 2_550,
        per_km_upper_idr: 2_800,
        min_fare_lower_idr: 10_200,
        min_fare_upper_idr: 11_200,
        min_fare_covers_km: 4,
        location: 'Lampiran II angka 2',
        note: null,
        source_instrument: 'KP 667 Tahun 2022',
        effective_date: '2022-09-07',
        source_url: 'https://example.test/ojol',
      }],
    });
  });

  const hetPrices = await service.getHetPrices({ commodity: 'lpg_3kg' });
  assert.equal(hetPrices[0]?.amountIdr, 18_000);
  assert.equal((await service.getHetPrices({ region: 'Jawa Timur' })).length, 2);
  assert.equal((await service.getFuelPrices('ron90'))[0]?.priceIdrPerLitre, 10_000);
  assert.equal((await service.getOjolTariffs('zona_2'))[0]?.minFareUpperIdr, 11_200);
  assert.equal(requests.filter((url) => url.pathname.endsWith('/het-prices')).length, 1);
  assert.equal(requests.find((url) => url.pathname.endsWith('/het-prices'))?.search, '');
});

test('caches fixed price endpoints for 24 hours and formats Rupiah', async () => {
  let now = 0;
  const { service, requests } = serviceWith((url) => {
    if (url.pathname.endsWith('/fuel-prices')) {
      return response({ fuel_prices: [] });
    }
    return response({ zones: [] });
  }, { now: () => now });
  await service.getFuelPrices();
  await service.getFuelPrices();
  assert.equal(requests.length, 1);
  assert.equal(service.formatRupiah(2_327_386), 'Rp 2.327.386');
  now += 24 * 60 * 60 * 1000;
  await service.getFuelPrices();
  assert.equal(requests.length, 2);
});

test('reports Indonesian HTTP errors, Retry-After, and invalid API shapes', async () => {
  for (const [status, code, message] of [
    [400, 'bad-request', 'HTTP 400'],
    [404, 'not-found', 'HTTP 404'],
    [429, 'rate-limited', 'setelah 30 detik'],
    [500, 'server-error', 'HTTP 500'],
  ] as const) {
    const { service } = serviceWith(() =>
      response({}, status, status === 429 ? { 'Retry-After': '30' } : {})
    );
    await assert.rejects(service.getFuelPrices(), (error: unknown) =>
      error instanceof PublicPriceServiceError &&
      error.code === code &&
      error.message.includes(message)
    );
  }
  const { service } = serviceWith(() => response({ prices: [] }));
  await assert.rejects(service.getLatestFoodPrices(), (error: unknown) =>
    error instanceof PublicPriceServiceError && error.code === 'invalid-response'
  );
});
