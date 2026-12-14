import type { BotPlugin } from './plugin.types.js';

const tebakPlugin: BotPlugin = {
  name: 'tebak',
  commands: ['tebak', 'petunjuk'],
  guards: { groupOnly: true },
  menuEntries: [
    {
      command: 'tebak',
      category: 'Game dan trivia',
      icon: '🎯',
      description: 'Tebak gambar grup: 20 gambar per level, dengan batas 5 menit per soal.',
      usage: '.tebak | .tebak mulai | .tebak level',
      groupOnly: true,
    },
    {
      command: 'petunjuk',
      category: 'Game dan trivia',
      icon: '💡',
      description: 'Tampilkan petunjuk untuk soal tebak gambar yang sedang aktif.',
      usage: '.petunjuk',
      groupOnly: true,
    },
  ],
  async handle(context, services) {
    if (context.command === 'petunjuk') {
      const result = services.tebakVM.hint({
        chatId: context.chatId,
        isGroup: context.isGroup,
      });
      return { isMenu: true, menuText: result.text };
    }

    const result = await services.tebakVM.handleCommand({
      chatId: context.chatId,
      args: context.args,
      isGroup: context.isGroup,
      senderJid: context.senderJid || context.senderId,
      senderName: context.senderName,
    });
    if ('sentExternally' in result && result.sentExternally) {
      return { isMenu: true, menuText: '' };
    }
    if ('image' in result) {
      return { isMenu: true, image: result.image, menuText: result.caption };
    }
    return { isMenu: true, menuText: result.text };
  },
};

export default tebakPlugin;
