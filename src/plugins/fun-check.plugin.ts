import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'fun-check',
  menuEntries: [{
    command: 'cekkhodam',
    aliases: ['khodam', 'jodoh', 'cekjodoh', 'cekbucin', 'ceksultan', 'ceksabar', 'apakah', 'kapan'],
    category: 'Hiburan & Fun',
    icon: '🎲',
    description: 'Cek khodam, kecocokan dua orang, kadar bucin/sultan/sabar, atau tanya Kerang Ajaib (.cekkhodam @tag, .jodoh Budi & Siti, .cekbucin, .ceksultan, .ceksabar, .apakah besok hujan?, .kapan gajian?).',
  }],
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
