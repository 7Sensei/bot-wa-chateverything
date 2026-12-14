import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'fishing',
  menuEntries: [{
    command: 'mancing',
    aliases: ['pancing', 'fishing', 'topmancing', 'tasikan'],
    category: 'Hiburan & Fun',
    icon: '🎣',
    description: 'Main Mancing Mania: tangkap ikan, kumpulkan koin, upgrade joran, lihat tas dan papan peringkat (.mancing, .mancing tas, .mancing upgrade, .topmancing).',
  }],
  commands: ['mancing', 'pancing', 'fishing', 'topmancing', 'tasikan'],
  handle(context, services) {
    return services.fishingVM
      .handleCommand(
        context.command,
        context.args,
        context.senderJid ?? context.senderId,
        context.senderName
      )
      .then((text) => ({ isMenu: true, menuText: text }));
  },
};

export default plugin;
