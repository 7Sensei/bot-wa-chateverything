import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'wage',
  menuEntries: [{
    command: 'ump',
    aliases: ['umk', 'umr', 'upah'],
    category: 'Layanan Publik & Wilayah',
    icon: '💼',
    description: 'Cek daftar dan riwayat upah minimum provinsi serta UMK kabupaten/kota (.ump Jawa Tengah, .ump semua, .ump riwayat DKI Jakarta, .umk Kota Bandung).',
  }],
  commands: ['ump', 'umk', 'umr', 'upah'],
  async handle(context, services) {
    const rawInput = [context.command, ...context.args].join(' ');
    return {
      isMenu: true,
      menuText: await services.wageVM.handleCommand(rawInput),
    };
  },
};

export default plugin;
