import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'auto-sholat',
  guards: { groupOnly: true },
  menuEntries: [{
    command: 'autosholat',
    aliases: ['autoadzan'],
    category: 'Islami & Ibadah (MyQuran)',
    icon: '⏰',
    description: 'Atur pengingat sholat otomatis di grup (Khusus Owner).',
    groupOnly: true,
  }],
  commands: ['autosholat', 'autoadzan'],
  requiresGroupMetadata: ['autosholat', 'autoadzan'],
  async handle(context, services) {
    const text = await services.autoSholatVM.handleCommand(context);
    return { isMenu: true, menuText: text };
  },
};

export default plugin;
