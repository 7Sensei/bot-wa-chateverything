import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'comedy',
  commandGuards: {
    siapa: { groupOnly: true },
    ship: { groupOnly: true },
  },
  menuEntries: [
    { command: 'hilih', category: 'Hiburan & Fun', icon: '😂', description: 'Ubah teks atau pesan yang dibalas menjadi gaya hilih (.hilih aku suka kamu, balas pesan dengan .hilih).' },
    { command: 'mock', aliases: ['spongebob'], category: 'Hiburan & Fun', icon: '😂', description: 'Ubah teks atau pesan reply menjadi huruf kapital-kecil selang-seling (.mock aku suka kamu, .spongebob).' },
    { command: 'roast', category: 'Hiburan & Fun', icon: '😂', description: 'Kirim roast tongkrongan ringan untuk diri sendiri, nama, mention, atau pesan yang dibalas (.roast @tag, .roast Budi).' },
    { command: 'gombal', category: 'Hiburan & Fun', icon: '😂', description: 'Kirim gombalan receh untuk diri sendiri, nama, mention, atau pesan yang dibalas (.gombal @tag, .gombal Siti).' },
    { command: 'pantun', category: 'Hiburan & Fun', icon: '😂', description: 'Kirim pantun komedi empat baris secara acak (.pantun).' },
    { command: 'siapa', category: 'Hiburan & Fun', icon: '😂', description: 'Pilih satu peserta grup secara acak untuk menjawab pertanyaan (.siapa yang paling sering utang?).', groupOnly: true },
    { command: 'ship', category: 'Hiburan & Fun', icon: '💞', description: 'Pasangkan dua anggota grup secara acak dan cek kecocokannya.', groupOnly: true },
  ],
  commands: ['hilih', 'mock', 'spongebob', 'roast', 'gombal', 'pantun', 'siapa', 'ship'],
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
      botJid: context.botJid,
    });
    return { isMenu: true, menuText: result.text, mentions: result.mentions };
  },
};

export default plugin;
