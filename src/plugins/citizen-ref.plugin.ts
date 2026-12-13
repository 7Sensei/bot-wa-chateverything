import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'citizen-ref',
  commands: ['plat', 'cekplat', 'nopol', 'paspor', 'imigrasi', 'visa', 'kbli'],
  async handle(context, services) {
    const rawInput = [context.command, ...context.args].join(' ');
    return {
      isMenu: true,
      menuText: await services.citizenRefVM.handleCommand(rawInput),
    };
  },
};

export default plugin;
