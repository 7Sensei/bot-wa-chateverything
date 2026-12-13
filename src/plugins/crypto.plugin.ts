import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'crypto',
  menu: {
    category: 'Kripto',
    summary: 'Cek harga kripto atau konversi aset (.crypto, .crypto ETH, .crypto 1 btc eth).',
  },
  commands: ['crypto', 'koin', 'coin'],
  async handle(context, services) {
    return {
      isMenu: true,
      menuText: await services.cryptoVM.execute(context.args),
    };
  },
};

export default plugin;
