import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'football',
  guards: { cooldownMs: 3000 },
  commands: ['bola', 'klasemen', 'jadwalbola', 'skorbola'],
  menuEntries: [
    {
      command: 'bola',
      category: 'Olahraga & Sepak Bola',
      icon: '⚽',
      description: 'Lihat ringkasan liga sepak bola dari ESPN Soccer.',
    },
    {
      command: 'klasemen',
      category: 'Olahraga & Sepak Bola',
      icon: '🏆',
      description: 'Cek klasemen liga sepak bola.',
    },
    {
      command: 'jadwalbola',
      aliases: ['skorbola'],
      category: 'Olahraga & Sepak Bola',
      icon: '📅',
      description: 'Cek jadwal pertandingan dan skor live.',
    },
  ],
  async handle(context, services) {
    return {
      isMenu: true,
      menuText: await services.footballVM.handleCommand(context.command, context.args),
    };
  },
};

export default plugin;
