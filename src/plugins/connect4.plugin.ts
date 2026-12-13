import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'connect4',
  commands: ['c4', 'connect4', 'empatsebaris'],
  async handle(context, services) {
    const result = await services.connect4VM.handleCommand(context);
    return { isMenu: true, menuText: result.text, mentions: result.mentions };
  },
};

export default plugin;
