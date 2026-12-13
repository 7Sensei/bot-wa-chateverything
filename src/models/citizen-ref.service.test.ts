import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CitizenRefService,
  CitizenRefServiceError,
  type CitizenRefServiceOptions,
} from './citizen-ref.service.js';

function response(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

function serviceWith(
  respond: (url: URL, init?: RequestInit) => Response | Promise<Response>,
  options: Omit<CitizenRefServiceOptions, 'fetcher'> = {}
): { service: CitizenRefService; requests: Array<{ url: URL; init?: RequestInit }> } {
  const requests: Array<{ url: URL; init?: RequestInit }> = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    requests.push({ url, init });
    return respond(url, init);
  };
  return { service: new CitizenRefService({ ...options, fetcher }), requests };
}

const passportFee = (feeCode = 'passport_biasa_nonelektronik_5y', amount = 350_000) => ({
  fee_code: feeCode,
  category: 'passport',
  item: 'Paspor Biasa Nonelektronik, masa berlaku paling lama 5 tahun',
  unit: 'per permohonan',
  amount_idr: amount,
  location: 'Lampiran III huruf A angka 1',
  source_instrument: 'Peraturan Pemerintah Nomor 45 Tahun 2024',
  effective_date: '2024-12-17',
  source_url: 'https://example.test/pp45.pdf',
});

const kbliSearchItem = {
  code: '18201',
  level: 'kelompok',
  parent: '1820',
  title: 'REPRODUKSI MEDIA REKAMAN SUARA DAN PIRANTI LUNAK',
  source_instrument: 'Peraturan Badan Pusat Statistik Nomor 2 Tahun 2020',
  effective_date: '2020-09-24',
  source_url: 'https://example.test/kbli.pdf',
};

const kbliDetail = {
  item: {
    code: '62019',
    level: 'kelompok',
    parent: '6201',
    title: 'AKTIVITAS PEMROGRAMAN KOMPUTER LAINNYA',
    description: 'Kegiatan pemrograman dan pembuatan perangkat lunak.',
    source_instrument: 'Peraturan Badan Pusat Statistik Nomor 2 Tahun 2020',
    effective_date: '2020-09-24',
    source_url: 'https://example.test/kbli.pdf',
  },
  ancestors: [{
    code: 'J',
    level: 'kategori',
    parent: '',
    title: 'INFORMASI DAN KOMUNIKASI',
  }],
  children: [],
};

test('normalizes region-only plate prefixes and parses the actual registration response', async () => {
  const { service, requests } = serviceWith(() => response({
    valid: true,
    plate: 'K 1234 AA',
    prefix: 'K',
    region_name: 'Kab. Pati; Kab. Kudus; Kab. Jepara',
    source_instrument: 'Perpol No. 7 Tahun 2021',
    effective_date: '2021-05-05',
  }));
  const result = await service.validatePlate('k');
  assert.equal(result.valid, true);
  assert.equal(result.plate, 'K (kode wilayah)');
  assert.equal(result.prefix, 'K');
  assert.match(result.regionName, /Kab\. Kudus/);
  assert.equal(requests[0]?.url.searchParams.get('plate'), 'K 1234 AA');

  await service.validatePlate('B 1234 xyz');
  assert.equal(requests[1]?.url.searchParams.get('plate'), 'B 1234 AA');
  assert.doesNotMatch(requests[1]?.url.href || '', /1234%20XYZ/);
});

test('parses passport fees and applies the category query', async () => {
  const { service, requests } = serviceWith((url) => response({
    fees: [passportFee()],
  }));
  const fees = await service.getPassportFees('passport');
  assert.equal(fees[0]?.amountIdr, 350_000);
  assert.equal(requests[0]?.url.searchParams.get('category'), 'passport');
  assert.equal(service.formatRupiah(350_000), 'Rp 350.000');
});

test('searches KBLI by keyword and resolves matching codes to detail with ancestors and children', async () => {
  const { service, requests } = serviceWith((url) =>
    url.pathname.startsWith('/v1/kbli/')
      ? response(kbliDetail)
      : response({ total: 19, returned: 1, items: [kbliSearchItem] })
  );
  const search = await service.searchKbli('perangkat lunak', 5);
  assert.equal(search.kind, 'search');
  if (search.kind === 'search') {
    assert.equal(search.total, 19);
    assert.equal(search.items[0]?.code, '18201');
  }
  assert.equal(requests[0]?.url.searchParams.get('q'), 'perangkat lunak');
  assert.equal(requests[0]?.url.searchParams.get('limit'), '5');

  const detail = await service.searchKbli('62019');
  assert.equal(detail.kind, 'detail');
  if (detail.kind === 'detail') {
    assert.match(detail.item.description, /perangkat lunak/);
    assert.equal(detail.ancestors[0]?.code, 'J');
  }
  assert.equal(requests[1]?.url.pathname, '/v1/kbli/62019');
  assert.equal((await service.getKbliDetail('j')).item.code, '62019');
  assert.equal(requests[2]?.url.pathname, '/v1/kbli/J');
});

test('caches GET responses for 24 hours and refreshes after expiry', async () => {
  let now = 0;
  const { service, requests } = serviceWith(
    () => response({ valid: true, plate: 'K 1234 AA', prefix: 'K', region_name: 'Pati' }),
    { now: () => now }
  );
  await service.validatePlate('K');
  await service.validatePlate('K');
  assert.equal(requests.length, 1);
  now += 24 * 60 * 60 * 1000;
  await service.validatePlate('K');
  assert.equal(requests.length, 2);
});

test('rejects invalid local inputs and reports HTTP errors in Indonesian', async () => {
  const { service } = serviceWith(() => response({}));
  await assert.rejects(service.validatePlate(''), (error: unknown) =>
    error instanceof CitizenRefServiceError && error.code === 'bad-request'
  );
  await assert.rejects(service.searchKbli(''), (error: unknown) =>
    error instanceof CitizenRefServiceError && error.code === 'bad-request'
  );
  await assert.rejects(service.getKbliDetail('620199'), (error: unknown) =>
    error instanceof CitizenRefServiceError && error.code === 'bad-request'
  );

  for (const [status, code, message] of [
    [400, 'bad-request', 'HTTP 400'],
    [404, 'not-found', 'HTTP 404'],
    [429, 'rate-limited', 'setelah 20 detik'],
    [500, 'server-error', 'HTTP 500'],
  ] as const) {
    const failing = serviceWith(() =>
      response({}, status, status === 429 ? { 'Retry-After': '20' } : {})
    ).service;
    await assert.rejects(failing.getPassportFees(), (error: unknown) =>
      error instanceof CitizenRefServiceError &&
      error.code === code &&
      error.message.includes(message)
    );
  }
});
