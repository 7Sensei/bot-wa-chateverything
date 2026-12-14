import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'public-price',
  guards: { cooldownMs: 3000 },
  menuEntries: [
    {
      command: 'sembako',
      aliases: ['pangan', 'hargapangan', 'het'],
      category: 'Layanan Publik & Wilayah',
      icon: '🛒',
      description: 'Cek harga pangan dan HET beras atau LPG.',
    },
    {
      command: 'bbm',
      category: 'Layanan Publik & Wilayah',
      icon: '⛽',
      description: 'Cek harga BBM subsidi.',
    },
    {
      command: 'ojol',
      aliases: ['tarifojol'],
      category: 'Layanan Publik & Wilayah',
      icon: '🛵',
      description: 'Cek batas tarif ojek online.',
    },
  ],
  commands: ['sembako', 'pangan', 'hargapangan', 'het', 'bbm', 'ojol', 'tarifojol'],
  async handle(context, services) {
    const rawInput = [context.command, ...context.args].join(' ');
    return {
      isMenu: true,
      menuText: await services.publicPriceVM.handleCommand(rawInput),
    };
  },
};

export default plugin;
