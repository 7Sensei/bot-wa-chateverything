import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  FoodCommodity,
  FuelPrice,
  HetPrice,
  LatestFoodPrices,
  OjolTariff,
} from '../models/public-price.service.js';
import { PublicPriceViewModel, type PublicPriceServiceContract } from './public-price.vm.js';

const foodCatalog: FoodCommodity[] = [{
  code: 'beras',
  nameId: 'Beras',
  nameEn: 'Rice',
  unit: 'Rp/kg',
  markets: ['tradisional', 'modern'],
  items: [{
    code: 'beras_medium_1',
    nameId: 'Beras Kualitas Medium I',
    nameEn: 'Rice, medium quality I',
    unit: 'Rp/kg',
    markets: ['tradisional', 'modern'],
  }],
}];

const foodData: LatestFoodPrices = {
  source: 'PIHPS Nasional, Bank Indonesia',
  sourceInstrument: 'PIHPS',
  sourceUrl: 'https://example.test/food',
  unit: 'Rp/kg',
  priceType: 'province value',
  market: null,
  observedOnMax: '2026-12-11',
  national: [],
  prices: [
    {
      provinceCode: '33',
      provinceName: 'Jawa Tengah',
      commodity: 'beras',
      market: 'tradisional',
      period: '2026-12',
      observedOn: '2026-12-11',
      priceIdrPerKg: 15_800,
      unit: 'Rp/kg',
    },
    {
      provinceCode: '32',
      provinceName: 'Jawa Barat',
      commodity: 'beras',
      market: 'tradisional',
      period: '2026-12',
      observedOn: '2026-12-11',
      priceIdrPerKg: 16_200,
      unit: 'Rp/kg',
    },
  ],
};

const hetPrices: HetPrice[] = [
  {
    hetCode: 'beras_medium_jawa',
    commodity: 'beras_medium',
    region: 'Jawa, Lampung dan Sumatera Selatan',
    unit: 'IDR per kg',
    amountIdr: 13_500,
    location: 'Lampiran wilayah 1',
    note: null,
    sourceInstrument: 'Keputusan Kepala Badan Pangan Nasional Nomor 299 Tahun 2025',
    effectiveDate: '2025-08-22',
    sourceUrl: 'https://example.test/het',
  },
  {
    hetCode: 'lpg_3kg_jatim',
    commodity: 'lpg_3kg',
    region: 'Jawa Timur',
    unit: 'IDR per tabung 3 kg',
    amountIdr: 18_000,
    location: 'Diktum KESATU',
    note: 'Harga di pangkalan',
    sourceInstrument: 'Keputusan Gubernur Jawa Timur Nomor 100.3.3.1/801/KPTS/013/2024',
    effectiveDate: '2024-12-24',
    sourceUrl: 'https://example.test/lpg',
  },
];

const fuelPrices: FuelPrice[] = [{
  fuelCode: 'ron90',
  fuelName: 'Bensin RON 90',
  category: 'bbm_khusus_penugasan',
  priceIdrPerLitre: 10_000,
  taxesIncluded: 'PPN and PBBKB',
  note: 'Grade Pertalite',
  sourceInstrument: 'Keputusan Menteri ESDM Nomor 218.K/MG.01/MEM.M/2022',
  effectiveDate: '2022-09-03',
  sourceUrl: 'https://example.test/fuel',
}];

const ojolTariffs: OjolTariff[] = [{
  zoneCode: 'zona_2',
  zone: 'II',
  regions: 'Jakarta, Bogor, Depok, Tangerang, dan Bekasi',
  perKmLowerIdr: 2_550,
  perKmUpperIdr: 2_800,
  minFareLowerIdr: 10_200,
  minFareUpperIdr: 11_200,
  minFareCoversKm: 4,
  location: 'Lampiran II angka 2',
  note: null,
  sourceInstrument: 'Keputusan Menteri Perhubungan Nomor KP 667 Tahun 2022',
  effectiveDate: '2022-09-07',
  sourceUrl: 'https://example.test/ojol',
}];

const unsupported = async (): Promise<never> => {
  throw new Error('Unexpected service call.');
};

function createService(
  overrides: Partial<PublicPriceServiceContract> = {}
): PublicPriceServiceContract {
  return {
    getFoodCommodities: async () => foodCatalog,
    findProvince: async (query) => {
      const normalized = query.toLocaleLowerCase('id-ID');
      if (normalized === 'jateng' || normalized === 'jawa tengah') return { code: '33', name: 'Jawa Tengah' };
      if (normalized === 'jabar' || normalized === 'jawa barat') return { code: '32', name: 'Jawa Barat' };
      return null;
    },
    getLatestFoodPrices: async () => foodData,
    getHetPrices: async () => hetPrices,
    getFuelPrices: async () => fuelPrices,
    getOjolTariffs: async () => ojolTariffs,
    formatRupiah: (amount) => `Rp ${amount.toLocaleString('id-ID')}`,
    ...overrides,
  };
}

test('shows commodity guide and supports commodity, province, and combined food price queries', async () => {
  const calls: unknown[] = [];
  const vm = new PublicPriceViewModel(createService({
    getLatestFoodPrices: async (options) => {
      calls.push(options);
      return foodData;
    },
  }));
  const guide = await vm.handleCommand('.sembako');
  assert.match(guide, /Kelompok tersedia: Beras/);
  assert.match(guide, /\.sembako beras jateng/);
  assert.match(guide, /Sumber: Refnusa \(PIHPS BI, Kementerian ESDM, Kemenhub & Badan Pangan Nasional\)/);

  const commodity = await vm.handleCommand('.pangan beras');
  assert.match(commodity, /Harga Beras seluruh provinsi/);
  assert.match(commodity, /terendah Rp 15\.800 \(Jawa Tengah\)/);
  assert.match(commodity, /tertinggi Rp 16\.200 \(Jawa Barat\)/);
  assert.match(commodity, /Jawa Barat: Rp 16\.200\/kg/);

  const province = await vm.handleCommand('.hargapangan jateng');
  assert.match(province, /Harga pangan — Jawa Tengah/);
  const combined = await vm.handleCommand('.sembako beras Jawa Tengah');
  assert.match(combined, /Harga Beras — Jawa Tengah/);
  assert.deepEqual(calls, [
    { commodity: 'beras' },
    { provinceQuery: 'jateng' },
    { commodity: 'beras', provinceQuery: 'Jawa Tengah' },
  ]);
});

test('renders HET by category and region with legal basis', async () => {
  const vm = new PublicPriceViewModel(createService());
  const all = await vm.handleCommand('.het');
  assert.match(all, /Beras Medium — Jawa/);
  assert.match(all, /Lpg 3kg — Jawa Timur/);
  assert.match(all, /Keputusan Kepala Badan Pangan Nasional Nomor 299 Tahun 2025/);
  assert.match(await vm.handleCommand('.het lpg'), /Rp 18\.000 per tabung 3 kg/);
  const regions = await vm.handleCommand('.het wilayah');
  assert.match(regions, /Harga Eceran Tertinggi/);
  assert.doesNotMatch(regions, /lpg_3kg/);
});

test('supports subsidized fuel and ojol zone aliases and displays official tariff details', async () => {
  let fuelRequested: string | undefined;
  let zoneRequested: string | undefined;
  const vm = new PublicPriceViewModel(createService({
    getFuelPrices: async (fuel) => {
      fuelRequested = fuel;
      return fuelPrices;
    },
    getOjolTariffs: async (zone) => {
      zoneRequested = zone;
      return ojolTariffs;
    },
  }));
  const fuel = await vm.handleCommand('.bbm pertalite');
  assert.equal(fuelRequested, 'ron90');
  assert.match(fuel, /Pertalite \(RON 90\): Rp 10\.000\/liter/);
  assert.match(fuel, /Keputusan Menteri ESDM Nomor 218/);

  const ojol = await vm.handleCommand('.tarifojol Jabodetabek');
  assert.equal(zoneRequested, 'zona_2');
  assert.match(ojol, /Zona II/);
  assert.match(ojol, /Rp 2\.550–Rp 2\.800/);
  assert.match(ojol, /Biaya jasa minimal \(4 km\): Rp 10\.200–Rp 11\.200/);
  assert.match(ojol, /KP 667 Tahun 2022/);
});

test('reports invalid lookups and service failures in Indonesian with source attribution', async () => {
  const unknown = await new PublicPriceViewModel(createService()).handleCommand('.sembako komoditas-fiktif');
  assert.match(unknown, /tidak dikenali/);
  assert.match(unknown, /Sumber: Refnusa/);
  const failed = await new PublicPriceViewModel(createService({
    getFuelPrices: unsupported,
  })).handleCommand('.bbm');
  assert.match(failed, /Unexpected service call/);
  assert.match(failed, /Sumber: Refnusa/);
});
