import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'bmkg',
  guards: { cooldownMs: 3000 },
  menuEntries: [{
    command: 'bmkg',
    aliases: ['gempa', 'infogempa', 'cuaca', 'prakiraancuaca', 'nowcast', 'peringatancuaca'],
    category: 'Cuaca & Gempa (BMKG)',
    description: 'Cek gempa terbaru dan peta guncangan, gempa M 5.0+ atau dirasakan, prakiraan cuaca 3 hari, serta peringatan dini (.gempa, .gempa dirasakan, .cuaca Kudus, .nowcast).',
  }],
  commands: [
    'bmkg',
    'gempa',
    'infogempa',
    'cuaca',
    'prakiraancuaca',
    'nowcast',
    'peringatancuaca',
  ],
  async handle(context, services) {
    const rawInput = [context.command, ...context.args].join(' ');
    const result = await services.bmkgVM.handleCommandResult(rawInput);
    return {
      isMenu: true,
      menuText: result.text,
      ...(result.imageUrl ? { imageUrl: result.imageUrl } : {}),
    };
  },
};

export default plugin;
