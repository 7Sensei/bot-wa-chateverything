import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'citizen-ref',
  guards: { cooldownMs: 3000 },
  menuEntries: [{
    command: 'plat',
    aliases: ['cekplat', 'nopol', 'paspor', 'imigrasi', 'visa', 'kbli'],
    category: 'Layanan Publik & Wilayah',
    description: 'Cari referensi asal plat nomor kendaraan, tarif PNBP paspor/visa, serta kode dan uraian KBLI 2020 (.plat K, .paspor, .visa, .kbli 62019).',
  }],
  commands: ['plat', 'cekplat', 'nopol', 'paspor', 'imigrasi', 'visa', 'kbli'],
  async handle(context, services) {
    const rawInput = [context.command, ...context.args].join(' ');
    return {
      isMenu: true,
      menuText: await services.citizenRefVM.handleCommand(rawInput),
    };
  },
};

export default plugin;
