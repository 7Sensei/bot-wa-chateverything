import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'comedy',
  menu: [
    { commands: ['hilih'], category: 'Hiburan & Fun', summary: 'Ubah teks atau pesan yang dibalas menjadi gaya hilih (.hilih aku suka kamu, balas pesan dengan .hilih).' },
    { commands: ['mock', 'spongebob'], category: 'Hiburan & Fun', summary: 'Ubah teks atau pesan reply menjadi huruf kapital-kecil selang-seling (.mock aku suka kamu, .spongebob).' },
    { commands: ['roast'], category: 'Hiburan & Fun', summary: 'Kirim roast tongkrongan ringan untuk diri sendiri, nama, mention, atau pesan yang dibalas (.roast @tag, .roast Budi).' },
    { commands: ['gombal'], category: 'Hiburan & Fun', summary: 'Kirim gombalan receh untuk diri sendiri, nama, mention, atau pesan yang dibalas (.gombal @tag, .gombal Siti).' },
    { commands: ['pantun'], category: 'Hiburan & Fun', summary: 'Kirim pantun komedi empat baris secara acak (.pantun).' },
    { commands: ['siapa'], category: 'Hiburan & Fun', summary: 'Pilih satu peserta grup secara acak untuk menjawab pertanyaan (.siapa yang paling beban pas mabar?).' },
  ],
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
