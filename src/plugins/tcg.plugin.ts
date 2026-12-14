import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'tcg',
  guards: { cooldownMs: 3000 },
  menuEntries: [{
    command: 'tcg',
    aliases: ['card', 'kartu'],
    category: 'Trading Card Game (TCG)',
    icon: '🃏',
    description: 'Cari kartu, cek detail dan riwayat harga, daftar set atau TCG (.tcg one-piece luffy, .tcg detail 253325, .tcg sets pokemon, .tcg list).',
  }],
  commands: ['tcg', 'card', 'kartu'],
  async handle(context, services) {
    const result = await services.tcgVM.handleCommandResult(context.args);
    return {
      isMenu: true,
      menuText: result.text,
      ...(result.imageUrl ? { imageUrl: result.imageUrl } : {}),
    };
  },
};

export default plugin;
