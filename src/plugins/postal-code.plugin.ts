import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'postal-code',
  menuEntries: [{
    command: 'kodepos',
    aliases: ['pos', 'postal', 'cekkodepos'],
    category: 'Layanan Publik & Wilayah',
    icon: '📮',
    description: 'Cari kode pos berdasarkan kode atau nama wilayah, serta lihat daftar provinsi dan kabupaten/kota (.kodepos 10110, .kodepos Kalirejo, Kudus, .kodepos provinsi).',
  }],
  commands: ['kodepos', 'pos', 'postal', 'cekkodepos'],
  async handle(context, services) {
    const rawInput = [context.command, ...context.args].join(' ');
    return {
      isMenu: true,
      menuText: await services.postalCodeVM.handleCommand(rawInput),
    };
  },
};

export default plugin;
