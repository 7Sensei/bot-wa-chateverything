import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  KbliDetailResult,
  KbliSearchResult,
  PassportFee,
  PlateValidationResult,
} from '../models/citizen-ref.service.js';
import { CitizenRefViewModel, type CitizenRefServiceContract } from './citizen-ref.vm.js';

const plateResult: PlateValidationResult = {
  valid: true,
  plate: 'K (kode wilayah)',
  prefix: 'K',
  regionName: 'Kab. Pati; Kab. Kudus; Kab. Jepara',
  sourceInstrument: 'Peraturan Kepolisian Negara Republik Indonesia Nomor 7 Tahun 2021',
  effectiveDate: '2021-05-05',
};

const passportFees: PassportFee[] = [{
  feeCode: 'passport_biasa_nonelektronik_5y',
  category: 'passport',
  item: 'Paspor Biasa Nonelektronik, masa berlaku paling lama 5 tahun',
  unit: 'per permohonan',
  amountIdr: 350_000,
  location: 'Lampiran III huruf A angka 1',
  sourceInstrument: 'Peraturan Pemerintah Nomor 45 Tahun 2024',
  effectiveDate: '2024-12-17',
  sourceUrl: 'https://example.test/pp45.pdf',
}, {
  feeCode: 'visa_kunjungan_30d',
  category: 'visa',
  item: 'Visa Kunjungan paling lama 30 Hari',
  unit: 'per orang',
  amountIdr: 500_000,
  location: 'Lampiran III huruf B angka 1',
  sourceInstrument: 'Peraturan Pemerintah Nomor 45 Tahun 2024',
  effectiveDate: '2024-12-17',
  sourceUrl: 'https://example.test/pp45.pdf',
}];

const searchResult: KbliSearchResult = {
  kind: 'search',
  total: 1,
  returned: 1,
  items: [{
    code: '62019',
    level: 'kelompok',
    parent: '6201',
    title: 'AKTIVITAS PEMROGRAMAN KOMPUTER LAINNYA',
  }],
};

const detailResult: KbliDetailResult = {
  kind: 'detail',
  item: {
    code: '62019',
    level: 'kelompok',
    parent: '6201',
    title: 'AKTIVITAS PEMROGRAMAN KOMPUTER LAINNYA',
    description: 'Kegiatan pemrograman dan pembuatan perangkat lunak.',
    sourceInstrument: 'Peraturan Badan Pusat Statistik Nomor 2 Tahun 2020',
  },
  ancestors: [{
    code: 'J',
    level: 'kategori',
    parent: '',
    title: 'INFORMASI DAN KOMUNIKASI',
  }],
  children: [],
};

const unsupported = async (): Promise<never> => {
  throw new Error('Unexpected service call.');
};

function createService(
  overrides: Partial<CitizenRefServiceContract> = {}
): CitizenRefServiceContract {
  return {
    validatePlate: async () => plateResult,
    getPassportFees: async () => passportFees,
    searchKbli: async () => searchResult,
    getKbliDetail: async () => detailResult,
    formatRupiah: (amount) => `Rp ${amount.toLocaleString('id-ID')}`,
    ...overrides,
  };
}

test('formats valid plates, handles invalid plates, and accepts regional prefix aliases', async () => {
  let submittedPlate = '';
  const vm = new CitizenRefViewModel(createService({
    validatePlate: async (plate) => {
      submittedPlate = plate;
      return plateResult;
    },
  }));
  const text = await vm.handleCommand('.plat K');
  assert.equal(submittedPlate, 'K');
  assert.match(text, /Plat: \*K \(kode wilayah\)\*/);
  assert.match(text, /Kab\. Pati; Kab\. Kudus/);
  assert.match(text, /Peraturan Kepolisian.*Nomor 7 Tahun 2021/);
  assert.match(text, /Sumber: Refnusa \(Kemendagri, Polri, Ditjen Imigrasi & BPS\)/);

  const invalid = await new CitizenRefViewModel(createService({
    validatePlate: async () => ({ ...plateResult, valid: false }),
  })).handleCommand('.nopol Q 123');
  assert.match(invalid, /tidak dikenali/);
  assert.match(await vm.handleCommand('.cekplat'), /Masukkan kode atau plat/);
});

test('routes passport and visa aliases to the correct official PNBP list', async () => {
  const categories: Array<string | undefined> = [];
  const vm = new CitizenRefViewModel(createService({
    getPassportFees: async (category) => {
      categories.push(category);
      return passportFees.filter((fee) => !category || fee.category === category);
    },
  }));
  const passport = await vm.handleCommand('.paspor');
  assert.match(passport, /Tarif PNBP Paspor/);
  assert.match(passport, /Rp 350\.000/);
  assert.match(passport, /Peraturan Pemerintah Nomor 45 Tahun 2024/);
  const visa = await vm.handleCommand('.visa');
  assert.match(visa, /Tarif PNBP Visa Kunjungan/);
  assert.match(visa, /Rp 500\.000/);
  const all = await vm.handleCommand('.imigrasi');
  assert.match(all, /Tarif PNBP Paspor & Visa/);
  assert.deepEqual(categories, ['passport', 'visa', undefined]);
});

test('shows KBLI code details and keyword search results', async () => {
  const queries: string[] = [];
  const vm = new CitizenRefViewModel(createService({
    searchKbli: async (query) => {
      queries.push(query);
      return query === '62019' ? detailResult : searchResult;
    },
  }));
  const detail = await vm.handleCommand('.kbli 62019');
  assert.match(detail, /KBLI 62019 — AKTIVITAS PEMROGRAMAN KOMPUTER LAINNYA/);
  assert.match(detail, /Uraian: Kegiatan pemrograman/);
  assert.match(detail, /Induk:/);
  assert.match(detail, /INFORMASI DAN KOMUNIKASI/);
  assert.match(detail, /Sub-kode turunan: tidak ada/);

  const search = await vm.handleCommand('.kbli warung kopi');
  assert.match(search, /Hasil Pencarian KBLI 2020\* \(1 dari 1\)/);
  assert.match(search, /Gunakan \.kbli 62019 untuk detail/);
  assert.deepEqual(queries, ['62019', 'warung kopi']);
});

test('handles empty KBLI input and service errors with source attribution', async () => {
  const vm = new CitizenRefViewModel(createService());
  assert.match(await vm.handleCommand('.kbli'), /Referensi KBLI 2020/);
  const failed = await new CitizenRefViewModel(createService({
    getPassportFees: unsupported,
  })).handleCommand('.paspor');
  assert.match(failed, /Unexpected service call/);
  assert.match(failed, /Sumber: Refnusa/);
});
