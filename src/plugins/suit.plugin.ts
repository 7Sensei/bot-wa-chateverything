import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'suit',
  commands: ['suit', 'rps', 'janken'],
  async handle(context, services) {
    const result = await services.suitVM.handleCommand(context);
    return { isMenu: true, menuText: result.text, mentions: result.mentions };
  },
};

export default plugin;
