import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'comedy',
  commands: ['hilih', 'mock', 'spongebob', 'roast', 'gombal', 'pantun', 'siapa'],
  handle(context, services) {
    const result = services.comedyVM.handleCommandResult(context.command, {
      rawInput: context.args.join(' '),
      quotedText: context.quotedText,
      mentionedJids: context.mentionedJids,
      quotedSenderJid: context.quotedSenderJid ?? context.quotedParticipant,
      senderJid: context.senderJid ?? context.senderId,
      senderName: context.senderName,
      isGroup: context.isGroup,
      groupParticipantJids: context.groupParticipantJids,
    });
    return { isMenu: true, menuText: result.text, mentions: result.mentions };
  },
};

export default plugin;
