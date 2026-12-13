import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'fun-check',
  commands: [
    'cekkhodam',
    'khodam',
    'jodoh',
    'cekjodoh',
    'cekbucin',
    'ceksultan',
    'ceksabar',
    'apakah',
    'kapan',
  ],
  handle(context, services) {
    const result = services.funCheckVM.handleCommandResult(context.command, {
      rawInput: context.args.join(' '),
      mentionedJids: context.mentionedJids,
      quotedSenderJid: context.quotedSenderJid ?? context.quotedParticipant,
      senderJid: context.senderJid ?? context.senderId,
      senderName: context.senderName,
    });
    return { isMenu: true, menuText: result.text, mentions: result.mentions };
  },
};

export default plugin;
