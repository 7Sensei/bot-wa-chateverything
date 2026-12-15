import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'fun-check',
  menuEntries: [{
    command: 'cekkhodam',
    aliases: ['khodam', 'jodoh', 'cekjodoh', 'cekbucin', 'ceksultan', 'ceksabar', 'apakah', 'kapan'],
    category: 'Hiburan & Fun',
    icon: '🎲',
    description: 'Cek khodam, kecocokan, bucin, iman, masa depan, mental, hoki, atau tanya Kerang Ajaib.',
  },
  {
    command: 'cekiman',
    aliases: ['cekdosa'],
    category: 'Hiburan & Fun',
    icon: '🕌',
    description: 'Cek persentase iman dan dosa beserta catatan malaikat.',
  },
  {
    command: 'cekmasadepan',
    aliases: ['cekkaya'],
    category: 'Hiburan & Fun',
    icon: '🔮',
    description: 'Ramalkan profesi dan kekayaan absurd pada tahun 2030.',
  },
  {
    command: 'cekmental',
    aliases: ['cekstress'],
    category: 'Hiburan & Fun',
    icon: '🧠',
    description: 'Cek tingkat stres dengan diagnosis dan resep kocak.',
  },
  {
    command: 'cekhoki',
    category: 'Hiburan & Fun',
    icon: '🍀',
    description: 'Cek keberuntungan, angka hoki, warna, dan peringatan hari ini.',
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
    'cekiman',
    'cekdosa',
    'cekmasadepan',
    'cekkaya',
    'cekmental',
    'cekstress',
    'cekhoki',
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
