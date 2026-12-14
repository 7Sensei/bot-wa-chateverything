import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'adventure',
  menuEntries: [{
    command: 'berburu',
    aliases: ['adventure', 'hunt', 'duel', 'topberburu'],
    category: 'Hiburan & Fun',
    icon: '⚔️',
    description: 'RPG petualangan persisten: berburu monster, naik level, pulihkan HP, upgrade perlengkapan, duel anggota, dan lihat ranking (.berburu, .berburu heal, .berburu upgrade senjata, .duel @tag, .topberburu).',
  }],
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
