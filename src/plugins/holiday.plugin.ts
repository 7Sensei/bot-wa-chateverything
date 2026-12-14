import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'holiday',
  menuEntries: [{
    command: 'libur',
    aliases: ['harilibur', 'tanggalmerah', 'cuti'],
    category: 'Hari Libur & Kalender (.libur)',
    icon: '🏖️',
    description: 'Cek libur nasional dan cuti bersama, kalender bulanan, hitung tanggal, pencarian, serta hari peringatan (.libur, .libur 2026, .libur desember, .libur 2026-12-25, .libur cari idul fitri).',
  }],
  commands: ['libur', 'harilibur', 'tanggalmerah', 'cuti'],
  async handle(context, services) {
    return {
      isMenu: true,
      menuText: await services.holidayVM.execute(context.args),
    };
  },
};

export default plugin;
