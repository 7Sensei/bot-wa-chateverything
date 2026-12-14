import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'suit',
  guards: { groupOnly: true },
  menuEntries: [{
    command: 'suit',
    aliases: ['rps', 'janken'],
    category: 'Hiburan & Fun',
    icon: '✊',
    description: 'Duel Batu-Gunting-Kertas di grup dengan pilihan rahasia lewat DM (.suit @tag; balas DM dengan batu, gunting, atau kertas).',
  }],
  commands: ['suit', 'rps', 'janken'],
  async handle(context, services) {
    const result = await services.suitVM.handleCommand(context);
    return { isMenu: true, menuText: result.text, mentions: result.mentions };
  },
};

export default plugin;
