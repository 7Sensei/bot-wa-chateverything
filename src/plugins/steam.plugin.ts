import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'steam',
  guards: { cooldownMs: 3000 },
  menuEntries: [{
    command: 'steam',
    category: 'Steam',
    icon: '🎮',
    description: 'Cari game, cek detail AppID, atau lihat diskon Steam Indonesia (.steam Dota 2, .steam 730, .steam diskon).',
  }],
  commands: ['steam'],
  async handle(context, services) {
    return {
      isMenu: true,
      menuText: await services.steamVM.execute(context.args),
    };
  },
};

export default plugin;
