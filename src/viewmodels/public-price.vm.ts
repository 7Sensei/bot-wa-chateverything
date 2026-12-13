import {
  publicPriceService,
  resolveFoodCommodityCode,
  type FuelCode,
  type LatestFoodPrices,
  type MarketType,
  type OjolZoneCode,
  type PublicPriceService,
} from '../models/public-price.service.js';

export interface PublicPriceServiceContract {
  getFoodCommodities: PublicPriceService['getFoodCommodities'];
  findProvince: PublicPriceService['findProvince'];
  getLatestFoodPrices: PublicPriceService['getLatestFoodPrices'];
  getHetPrices: PublicPriceService['getHetPrices'];
  getFuelPrices: PublicPriceService['getFuelPrices'];
  getOjolTariffs: PublicPriceService['getOjolTariffs'];
  formatRupiah: PublicPriceService['formatRupiah'];
}

const SOURCE = 'Sumber: Refnusa (PIHPS BI, Kementerian ESDM, Kemenhub & Badan Pangan Nasional)';
const MARKET_LABELS: Record<MarketType, string> = {
  tradisional: 'Tradisional',
  modern: 'Modern',
};

function normalizeText(value: string): string {
  return value.toLocaleLowerCase('id-ID').replace(/[_-]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function commodityName(code: string): string {
  return code
    .split('_')
    .map((word) => word.charAt(0).toLocaleUpperCase('id-ID') + word.slice(1))
    .join(' ');
}

export class PublicPriceViewModel {
  constructor(private readonly service: PublicPriceServiceContract = publicPriceService) {}

  async handleCommand(rawInput: string): Promise<string> {
    const [first, ...args] = rawInput.trim().replace(/^[.!/]+/, '').split(/\s+/).filter(Boolean);
    const command = (first || '').toLocaleLowerCase('id-ID');
    const knownCommands = new Set([
      'sembako', 'pangan', 'hargapangan', 'het', 'bbm', 'ojol', 'tarifojol',
    ]);
    const normalizedCommand = knownCommands.has(command) ? command : 'sembako';
    const inputArgs = knownCommands.has(command) ? args : [first || '', ...args].filter(Boolean);

    try {
      switch (normalizedCommand) {
        case 'sembako':
        case 'pangan':
        case 'hargapangan':
          return await this.handleFoodPrices(inputArgs);
        case 'het':
          return await this.handleHet(inputArgs);
        case 'bbm':
          return await this.handleFuel(inputArgs);
        case 'ojol':
        case 'tarifojol':
          return await this.handleOjol(inputArgs);
        default:
          return this.withSource(this.help());
      }
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : 'Terjadi kesalahan saat mengambil data harga publik.';
      return this.withSource(`❌ ${message}`);
    }
  }

  private async handleFoodPrices(args: string[]): Promise<string> {
    if (args.length === 0 || normalizeText(args[0] || '') === 'help') {
      const groups = await this.service.getFoodCommodities();
      return this.withSource([
        '🛒 *Panduan Harga Pangan*',
        '• Harga komoditas seluruh provinsi: .sembako beras',
        '• Harga semua komoditas di provinsi: .sembako jateng',
        '• Harga komoditas di provinsi: .sembako beras jateng',
        '• Alias: .pangan dan .hargapangan',
        '',
        `Kelompok tersedia: ${groups.map(({ nameId }) => nameId).join(', ')}.`,
        'Item khusus tersedia, misalnya .sembako beras medium 1 atau .sembako cabai rawit merah.',
      ].join('\n'));
    }

    const query = args.join(' ');
    const wholeCommodity = resolveFoodCommodityCode(query);
    if (wholeCommodity) {
      const data = await this.service.getLatestFoodPrices({ commodity: wholeCommodity });
      return this.renderFoodPrices(data, `Harga ${commodityName(wholeCommodity)} seluruh provinsi`);
    }

    const wholeProvince = await this.service.findProvince(query);
    if (wholeProvince) {
      const data = await this.service.getLatestFoodPrices({ provinceQuery: query });
      return this.renderFoodPrices(data, `Harga pangan — ${wholeProvince.name}`, false);
    }

    for (let split = args.length - 1; split > 0; split -= 1) {
      const commodityQuery = args.slice(0, split).join(' ');
      const provinceQuery = args.slice(split).join(' ');
      const commodity = resolveFoodCommodityCode(commodityQuery);
      if (!commodity) continue;
      const province = await this.service.findProvince(provinceQuery);
      if (!province) continue;
      const data = await this.service.getLatestFoodPrices({
        commodity,
        provinceQuery,
      });
      return this.renderFoodPrices(
        data,
        `Harga ${commodityName(commodity)} — ${province.name}`
      );
    }

    return this.withSource(
      `Komoditas atau provinsi "${query}" tidak dikenali. Gunakan .sembako untuk panduan dan daftar komoditas.`
    );
  }

  private renderFoodPrices(data: LatestFoodPrices, title: string, showRange = true): string {
    if (data.prices.length === 0) {
      return this.withSource(`${title}\nData harga terbaru belum tersedia.`);
    }
    const sorted = [...data.prices].sort((a, b) => a.priceIdrPerKg - b.priceIdrPerKg);
    const lowest = sorted[0]!;
    const highest = sorted[sorted.length - 1]!;
    const grouped = new Map<string, typeof data.prices>();
    for (const price of data.prices) {
      const key = price.commodity;
      const group = grouped.get(key) || [];
      group.push(price);
      grouped.set(key, group);
    }
    const rows = [...grouped.entries()].flatMap(([commodity, prices]) => [
      `*${commodityName(commodity)}*`,
      ...prices
        .sort((a, b) => a.provinceName.localeCompare(b.provinceName, 'id-ID'))
        .map((price) =>
          `• ${price.provinceName}: ${this.service.formatRupiah(price.priceIdrPerKg)}/${price.unit.replace('Rp/', '')} (${MARKET_LABELS[price.market]})`
        ),
    ]);
    return this.withSource([
      `🛒 *${title}*`,
      ...(data.observedOnMax ? [`Tanggal data: ${data.observedOnMax}`] : []),
      ...(showRange
        ? [`Rentang: terendah ${this.service.formatRupiah(lowest.priceIdrPerKg)} (${lowest.provinceName}) — tertinggi ${this.service.formatRupiah(highest.priceIdrPerKg)} (${highest.provinceName}).`]
        : []),
      ...rows,
    ].join('\n'));
  }

  private async handleHet(args: string[]): Promise<string> {
    const query = normalizeText(args.join(' '));
    let prices;
    if (!query || query === 'help') {
      prices = await this.service.getHetPrices();
    } else if (query === 'beras') {
      prices = (await this.service.getHetPrices())
        .filter((price) => price.commodity.startsWith('beras_'));
    } else if (query === 'lpg' || query === 'lpg 3kg') {
      prices = await this.service.getHetPrices({ commodity: 'lpg_3kg' });
    } else if (query === 'wilayah') {
      prices = (await this.service.getHetPrices())
        .filter((price) => price.commodity.startsWith('beras_'));
    } else {
      return this.withSource('Pilihan .het: beras, lpg, atau wilayah. Contoh: .het wilayah');
    }
    if (prices.length === 0) return this.withSource('Data HET tidak tersedia untuk pilihan tersebut.');
    const sources = [...new Set(prices.map(({ sourceInstrument }) => sourceInstrument))];
    return this.withSource([
      '🏷️ *Harga Eceran Tertinggi (HET)*',
      ...prices.map((price) =>
        `• ${commodityName(price.commodity)} — ${price.region}: ${this.service.formatRupiah(price.amountIdr)} per ${price.unit.replace(/^IDR per /, '')}.`
      ),
      '',
      `Dasar hukum: ${sources.join('; ')}`,
    ].join('\n'));
  }

  private async handleFuel(args: string[]): Promise<string> {
    const query = normalizeText(args.join(' '));
    const aliases: Record<string, FuelCode> = {
      pertalite: 'ron90',
      'ron 90': 'ron90',
      solar: 'gas_oil',
      'minyak tanah': 'kerosene',
      kerosene: 'kerosene',
    };
    const fuel = query ? aliases[query] : undefined;
    if (query && !fuel) {
      return this.withSource('Pilihan .bbm: pertalite, solar, atau minyak tanah.');
    }
    const prices = await this.service.getFuelPrices(fuel);
    const labels: Record<FuelCode, string> = {
      ron90: 'Pertalite (RON 90)',
      gas_oil: 'Solar',
      kerosene: 'Minyak Tanah',
    };
    const instrument = prices[0]?.sourceInstrument;
    return this.withSource([
      '⛽ *Harga Eceran BBM Subsidi & Penugasan*',
      ...prices.map((price) =>
        `• ${labels[price.fuelCode]}: ${this.service.formatRupiah(price.priceIdrPerLitre)}/liter (${price.category.replace(/_/g, ' ')}).`
      ),
      ...(instrument ? [`Dasar hukum: ${instrument}`] : []),
    ].join('\n'));
  }

  private async handleOjol(args: string[]): Promise<string> {
    const query = normalizeText(args.join(' '));
    const zoneAliases: Record<string, OjolZoneCode> = {
      'zona 1': 'zona_1',
      zona_1: 'zona_1',
      'zona 2': 'zona_2',
      zona_2: 'zona_2',
      'zona 3': 'zona_3',
      zona_3: 'zona_3',
      jabodetabek: 'zona_2',
    };
    const zoneCode = query ? zoneAliases[query] : undefined;
    if (query && !zoneCode) {
      return this.withSource('Pilihan .ojol: zona 1, zona 2, zona 3, atau Jabodetabek.');
    }
    const tariffs = await this.service.getOjolTariffs(zoneCode);
    return this.withSource([
      '🛵 *Batas Tarif Ojek Online*',
      ...tariffs.map((tariff) => [
        `*Zona ${tariff.zone} — ${tariff.regions}*`,
        `• Batas tarif per km: ${this.service.formatRupiah(tariff.perKmLowerIdr)}–${this.service.formatRupiah(tariff.perKmUpperIdr)}`,
        `• Biaya jasa minimal (${tariff.minFareCoversKm} km): ${this.service.formatRupiah(tariff.minFareLowerIdr)}–${this.service.formatRupiah(tariff.minFareUpperIdr)}`,
      ].join('\n')),
      `Dasar hukum: ${tariffs[0]?.sourceInstrument || 'KP 667 Tahun 2022'}.`,
    ].join('\n\n'));
  }

  private help(): string {
    return [
      '🛍️ *Panduan Harga Publik*',
      '• Harga pangan: .sembako beras, .sembako jateng, .sembako beras jateng',
      '• HET: .het, .het beras, .het lpg, .het wilayah',
      '• BBM: .bbm, .bbm pertalite, .bbm solar, .bbm minyak tanah',
      '• Tarif ojol: .ojol, .ojol zona 2, .tarifojol jabodetabek',
    ].join('\n');
  }

  private withSource(message: string): string {
    return `${message}\n${SOURCE}`;
  }
}

export const publicPriceViewModel = new PublicPriceViewModel();
