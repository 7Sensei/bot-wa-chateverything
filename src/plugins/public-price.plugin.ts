import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'public-price',
  guards: { cooldownMs: 3000 },
  menuEntries: [{
    command: 'sembako',
    aliases: ['pangan', 'hargapangan', 'het', 'bbm', 'ojol', 'tarifojol'],
    category: 'Layanan Publik & Wilayah',
    description: 'Cek harga pangan per komoditas/provinsi, HET beras dan LPG, harga BBM subsidi, serta batas tarif ojek online (.sembako beras jateng, .het wilayah, .bbm pertalite, .ojol zona 2).',
  }],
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
