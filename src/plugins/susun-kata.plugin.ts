import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'susun-kata',
  guards: { groupOnly: true },
  menuEntries: [{
    command: 'susunkata',
    aliases: ['acakata'],
    category: 'Hiburan & Fun',
    icon: '🔤',
    description: 'Mulai game tebak susunan huruf 60 detik; jawab lewat reply, pesan langsung di grup, atau command (.susunkata, .susunkata jawaban, .acakata nyerah).',
  }],
  commands: ['susunkata', 'acakata'],
  handle(context, services) {
    const result = services.susunKataVM.handleCommand({
      chatId: context.chatId,
      command: context.command,
      args: context.args,
      senderId: context.senderId,
      senderJid: context.senderJid,
      senderName: context.senderName,
      quotedText: context.quotedText,
      isGroup: context.isGroup,
    });
    return { isMenu: true, menuText: result.text, mentions: result.mentions };
  },
};

export default plugin;
