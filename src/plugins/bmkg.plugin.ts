import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'bmkg',
  guards: { cooldownMs: 3000 },
  menuEntries: [
    {
      command: 'bmkg',
      category: 'Cuaca & Gempa (BMKG)',
      icon: '🌦️',
      description: 'Buka panduan informasi cuaca dan gempa BMKG.',
    },
    {
      command: 'gempa',
      aliases: ['infogempa'],
      category: 'Cuaca & Gempa (BMKG)',
      icon: '🌋',
      description: 'Cek gempa terbaru, peta guncangan, dan gempa yang dirasakan.',
    },
    {
      command: 'cuaca',
      aliases: ['prakiraancuaca'],
      category: 'Cuaca & Gempa (BMKG)',
      icon: '🌦️',
      description: 'Cek prakiraan cuaca tiga hari untuk wilayah.',
    },
    {
      command: 'nowcast',
      aliases: ['peringatancuaca'],
      category: 'Cuaca & Gempa (BMKG)',
      icon: '⚠️',
      description: 'Cek nowcast dan peringatan dini cuaca.',
    },
  ],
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
