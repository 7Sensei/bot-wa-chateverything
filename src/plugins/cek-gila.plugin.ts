import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'cek-gila',
  menuEntries: [{
    command: 'cekgila',
    aliases: ['gila'],
    category: 'Hiburan & Fun',
    icon: '🎲',
    description: 'Cek persentase kegilaan diri sendiri atau orang lain lewat tag, reply, atau nama (.cekgila @tag, .cekgila (reply pesan), .cekgila Budi).',
  }],
  commands: ['cekgila', 'gila'],
  handle(context, services) {
    const result = services.cekGilaVM.handleCommandResult({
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
