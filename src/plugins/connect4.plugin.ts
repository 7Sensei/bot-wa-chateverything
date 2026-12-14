import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'connect4',
  guards: { groupOnly: true },
  menuEntries: [{
    command: 'c4',
    aliases: ['connect4', 'empatsebaris'],
    category: 'Hiburan & Fun',
    icon: '🔴',
    description: 'Duel Connect 4 di grup: tantang anggota, jatuhkan bidak dengan angka kolom 1–7, atau menyerah (.c4 @tag, 1, .c4 4, .c4 menyerah).',
  }],
  commands: ['c4', 'connect4', 'empatsebaris'],
  async handle(context, services) {
    const result = await services.connect4VM.handleCommand(context);
    return { isMenu: true, menuText: result.text, mentions: result.mentions };
  },
};

export default plugin;
