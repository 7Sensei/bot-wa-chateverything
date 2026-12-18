import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'mbg',
  guards: { cooldownMs: 1000 },
  menuEntries: [{
    command: 'cekmbg',
    category: 'Hiburan & Fun',
    icon: '🍱',
    description: 'Dapatkan hero HOK perempuan dan skin secara acak.',
  }],
  commands: ['cekmbg'],
  async handle(context, services) {
    try {
      const result = await services.mbgVM.check({
        targetName: context.args.join(' '),
        mentionedJids: context.mentionedJids,
        quotedSenderJid: context.quotedSenderJid ?? context.quotedParticipant,
        senderName: context.senderName,
      });
      return {
        isMenu: true,
        menuText: result.text,
        imageUrl: result.imageUrl,
        mentions: result.mentions,
      };
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : 'Ada kendala saat mengambil gambar hero HOK. Coba lagi nanti ya.';
      return { isMenu: true, menuText: `Maaf, ${message}` };
    }
  },
};

export default plugin;
