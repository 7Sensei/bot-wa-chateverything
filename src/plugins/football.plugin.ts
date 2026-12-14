import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'football',
  commands: ['bola', 'klasemen', 'jadwalbola', 'skorbola'],
  menuEntries: [{
    command: 'bola',
    aliases: ['klasemen', 'jadwalbola', 'skorbola'],
    category: 'Olahraga & Sepak Bola',
    description: 'Cek klasemen, jadwal, skor live, dan ringkasan liga sepak bola dari ESPN Soccer (.bola, .klasemen epl, .jadwalbola liga1).',
  }],
  async handle(context, services) {
    return {
      isMenu: true,
      menuText: await services.footballVM.handleCommand(context.command, context.args),
    };
  },
};

export default plugin;
