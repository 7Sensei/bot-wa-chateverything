import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'exchange-rate',
  menuEntries: [{
    command: 'kurs',
    aliases: ['valas'],
    category: 'Nilai tukar',
    icon: '💱',
    description: 'Cek kurs referensi pasar dan simulasi konversi Rupiah (.kurs USD 100).',
  }],
  commands: ['kurs', 'valas'],
  async handle(context, services) {
    return {
      isMenu: true,
      menuText: await services.kursVM.getKurs(context.args),
    };
  },
};

export default plugin;
