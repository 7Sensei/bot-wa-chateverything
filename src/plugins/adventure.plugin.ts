import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'adventure',
  commands: ['berburu', 'adventure', 'hunt', 'duel', 'topberburu'],
  async handle(context, services) {
    const result = await services.adventureVM.handleCommand(
      context.command,
      context.args,
      context.senderJid ?? context.senderId,
      context.senderName,
      {
        mentionedJids: context.mentionedJids,
        quotedSenderJid: context.quotedSenderJid ?? context.quotedParticipant,
        isGroup: context.isGroup,
      }
    );
    return {
      isMenu: true,
      menuText: result.text,
      mentions: result.mentions,
    };
  },
};

export default plugin;
