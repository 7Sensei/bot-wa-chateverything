import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'freefire',
  guards: { cooldownMs: 3000 },
  menuEntries: [{
    command: 'ff',
    aliases: ['freefire', 'cekff'],
    category: 'Hiburan & Fun',
    icon: '🔥',
    description: 'Lihat panduan Free Fire dan statistik profil pemain (.ff, .ff <UID>).',
  }],
  commands: ['ff', 'freefire', 'cekff'],
  async handle(context, services) {
    const rawInput = [context.command, ...context.args].join(' ');
    return {
      isMenu: true,
      menuText: await services.freefireVM.handleCommand(rawInput),
    };
  },
};

export default plugin;
