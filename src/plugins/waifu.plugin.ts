import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'waifu',
  guards: { cooldownMs: 1000 },
  menuEntries: [{
    command: 'cekwaifu',
    aliases: ['waifu'],
    category: 'Hiburan & Fun',
    icon: '💖',
    description: 'Cek kecocokan waifu acak dari AniList (.cekwaifu @tag atau .cekwaifu nama).',
  }],
  commands: ['cekwaifu', 'waifu'],
  async handle(context, services) {
    try {
      const result = await services.waifuVM.check({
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
    } catch {
      return {
        isMenu: true,
        menuText: 'Maaf, data waifu sedang tidak bisa diambil. Coba lagi beberapa saat ya.',
      };
    }
  },
};

export default plugin;
