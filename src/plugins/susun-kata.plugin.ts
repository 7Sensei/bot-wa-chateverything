import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'susun-kata',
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
