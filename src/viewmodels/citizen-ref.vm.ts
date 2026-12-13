import {
  citizenRefService,
  type CitizenRefService,
  type KbliDetailResult,
  type KbliItem,
  type KbliSearchResult,
  type PassportCategory,
} from '../models/citizen-ref.service.js';

export interface CitizenRefServiceContract {
  validatePlate: CitizenRefService['validatePlate'];
  getPassportFees: CitizenRefService['getPassportFees'];
  searchKbli: CitizenRefService['searchKbli'];
  getKbliDetail: CitizenRefService['getKbliDetail'];
  formatRupiah: CitizenRefService['formatRupiah'];
}

const SOURCE = 'Sumber: Refnusa (Kemendagri, Polri, Ditjen Imigrasi & BPS)';

export class CitizenRefViewModel {
  constructor(private readonly service: CitizenRefServiceContract = citizenRefService) {}

  async handleCommand(rawInput: string): Promise<string> {
    const [first, ...args] = rawInput.trim().replace(/^[.!/]+/, '').split(/\s+/).filter(Boolean);
    const command = (first || '').toLocaleLowerCase('id-ID');
    const supportedCommands = new Set([
      'plat', 'cekplat', 'nopol', 'paspor', 'imigrasi', 'visa', 'kbli',
    ]);
    const normalizedCommand = supportedCommands.has(command) ? command : 'kbli';
    const inputArgs = supportedCommands.has(command) ? args : [first || '', ...args].filter(Boolean);

    try {
      switch (normalizedCommand) {
        case 'plat':
        case 'cekplat':
        case 'nopol':
          return await this.showPlate(inputArgs);
        case 'paspor':
        case 'imigrasi':
        case 'visa':
          return await this.showPassportFees(normalizedCommand, inputArgs);
        case 'kbli':
          return await this.showKbli(inputArgs);
        default:
          return this.withSource(this.help());
      }
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : 'Terjadi kesalahan saat mengambil referensi administrasi.';
      return this.withSource(`❌ ${message}`);
    }
  }

  private async showPlate(args: string[]): Promise<string> {
    const query = args.join(' ').trim();
    if (!query) {
      return this.withSource('Masukkan kode atau plat kendaraan. Contoh: .plat K, .plat AD, .plat B 1234 XYZ');
    }
    const result = await this.service.validatePlate(query);
    if (!result.valid) {
      return this.withSource(`❌ Format plat *${result.plate}* tidak dikenali sebagai format nomor kendaraan yang valid.`);
    }
    return this.withSource([
      '🚘 *Referensi Plat Kendaraan*',
      `Plat: *${result.plate}*`,
      `Kode wilayah: ${result.prefix}`,
      `Asal registrasi: ${result.regionName || 'Belum tersedia pada referensi.'}`,
      ...(result.sourceInstrument ? [`Dasar: ${result.sourceInstrument}`] : []),
    ].join('\n'));
  }

  private async showPassportFees(command: 'paspor' | 'imigrasi' | 'visa', args: string[]): Promise<string> {
    const requested = args[0]?.toLocaleLowerCase('id-ID');
    let category: PassportCategory | undefined;
    if (requested === 'paspor' || requested === 'passport') category = 'passport';
    else if (requested === 'visa') category = 'visa';
    else if (requested) return this.withSource('Pilihan .paspor: paspor atau visa.');
    else if (command === 'paspor') category = 'passport';
    else if (command === 'visa') category = 'visa';

    const fees = await this.service.getPassportFees(category);
    if (fees.length === 0) return this.withSource('Data tarif PNBP imigrasi belum tersedia.');
    const heading = category === 'passport'
      ? 'Tarif PNBP Paspor'
      : category === 'visa'
        ? 'Tarif PNBP Visa Kunjungan'
        : 'Tarif PNBP Paspor & Visa';
    const sources = [...new Set(fees.map(({ sourceInstrument }) => sourceInstrument))];
    return this.withSource([
      `🛂 *${heading}*`,
      ...fees.map((fee) => `• ${fee.item}: ${this.service.formatRupiah(fee.amountIdr)} (${fee.unit}).`),
      '',
      `Dasar hukum: ${sources.join('; ')}`,
    ].join('\n'));
  }

  private async showKbli(args: string[]): Promise<string> {
    const query = args.join(' ').trim();
    if (!query) {
      return this.withSource([
        '🏢 *Referensi KBLI 2020*',
        '• Detail kode: .kbli 62019',
        '• Cari kegiatan usaha: .kbli perangkat lunak',
        '• Contoh lain: .kbli warung kopi',
      ].join('\n'));
    }
    const result = await this.service.searchKbli(query, 10);
    return result.kind === 'detail'
      ? this.renderKbliDetail(result)
      : this.renderKbliSearch(query, result);
  }

  private renderKbliSearch(query: string, result: KbliSearchResult): string {
    if (result.items.length === 0) {
      return this.withSource(`Tidak ada hasil KBLI untuk "${query}".`);
    }
    return this.withSource([
      `🔎 *Hasil Pencarian KBLI 2020* (${result.returned} dari ${result.total})`,
      ...result.items.map((item) =>
        `• *${item.code}* — ${item.title} (${item.level}). Gunakan .kbli ${item.code} untuk detail.`
      ),
    ].join('\n'));
  }

  private renderKbliDetail(result: KbliDetailResult): string {
    return this.withSource([
      `🏢 *KBLI ${result.item.code} — ${result.item.title}*`,
      `Tingkat: ${result.item.level}`,
      `Uraian: ${result.item.description}`,
      ...this.renderHierarchy('Induk', result.ancestors),
      ...this.renderHierarchy('Sub-kode turunan', result.children),
      ...(result.item.sourceInstrument ? [`Dasar: ${result.item.sourceInstrument}`] : []),
    ].join('\n'));
  }

  private renderHierarchy(label: string, items: KbliItem[]): string[] {
    if (items.length === 0) return [`${label}: tidak ada.`];
    return [`${label}:`, ...items.map((item) => `  • ${item.code} — ${item.title} (${item.level})`)];
  }

  private help(): string {
    return [
      '📚 *Referensi Administrasi Indonesia*',
      '• Cek asal plat: .plat K atau .plat B 1234 XYZ',
      '• Tarif imigrasi: .paspor, .paspor visa, atau .visa',
      '• Kode bidang usaha: .kbli 62019 atau .kbli warung kopi',
      '• Perintah validasi NIK tidak tersedia demi menjaga privasi; jangan kirim NIK utuh di grup.',
    ].join('\n');
  }

  private withSource(message: string): string {
    return `${message}\n${SOURCE}`;
  }
}

export const citizenRefViewModel = new CitizenRefViewModel();
