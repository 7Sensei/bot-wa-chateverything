import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'waifu',
  guards: { cooldownMs: 1000 },
  menuEntries: [{
    command: 'cekwaifu',
    aliases: ['waifu'],
    category: 'Hiburan & Fun',
    icon: '💖',
    description: 'Cek kecocokan waifu acak dari MyAnimeList (.cekwaifu @tag atau .cekwaifu nama).',
  }],
  commands: ['cekwaifu', 'waifu'],
  async handle(context, services) {
    const result = await services.waifuVM.check({
      targetName: context.args.join(' '),
      mentionedJids: context.mentionedJids,
      senderName: context.senderName,
    });
    return {
      isMenu: true,
      menuText: result.text,
      imageUrl: result.imageUrl,
      mentions: result.mentions,
    };
  },
};

export default plugin;
