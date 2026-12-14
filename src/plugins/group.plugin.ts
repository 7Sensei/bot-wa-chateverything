import type { CommandPlugin } from './plugin.types.js';

const groupCommands = [
  'close', 'gc-close', 'groupclose',
  'open', 'gc-open', 'groupopen',
  'lock', 'gc-lock',
  'unlock', 'gc-unlock',
  'groupinfo', 'gc-info',
  'getlink', 'gc-link', 'grouplink',
  'resetlink', 'gc-reset',
  'setdesc', 'gc-desc',
  'setname', 'gc-rename',
  'add', 'gc-add',
  'kick', 'gc-kick', 'tendang',
  'promote', 'gc-promote',
  'demote', 'gc-demote',
  'delete', 'del',
];
const adminCommands = new Set(groupCommands.filter(
  (command) => command !== 'groupinfo' && command !== 'gc-info'
));

const plugin: CommandPlugin = {
  name: 'group-management',
  commandGuards: Object.fromEntries(groupCommands.map((command) => [
    command,
    {
      groupOnly: true,
      ...(adminCommands.has(command) ? { adminOnly: true, botAdminRequired: true } : {}),
    },
  ])),
  menuEntries: [
    { command: 'close', aliases: ['gc-close', 'groupclose'], category: 'Manajemen grup', icon: '👥', description: 'Tutup grup untuk anggota.', groupOnly: true },
    { command: 'open', aliases: ['gc-open', 'groupopen'], category: 'Manajemen grup', icon: '👥', description: 'Buka grup untuk anggota.', groupOnly: true },
    { command: 'lock', aliases: ['gc-lock'], category: 'Manajemen grup', icon: '👥', description: 'Kunci pengaturan grup.', groupOnly: true },
    { command: 'unlock', aliases: ['gc-unlock'], category: 'Manajemen grup', icon: '👥', description: 'Buka kunci pengaturan grup.', groupOnly: true },
    { command: 'groupinfo', aliases: ['gc-info'], category: 'Manajemen grup', icon: '👥', description: 'Tampilkan informasi grup.', groupOnly: true },
    { command: 'getlink', aliases: ['gc-link', 'grouplink'], category: 'Manajemen grup', icon: '🔗', description: 'Tampilkan tautan undangan grup.', groupOnly: true },
    { command: 'resetlink', aliases: ['gc-reset'], category: 'Manajemen grup', icon: '🔗', description: 'Buat ulang tautan undangan grup.', groupOnly: true },
    { command: 'setdesc', aliases: ['gc-desc'], category: 'Manajemen grup', icon: '👥', description: 'Ubah deskripsi grup.', groupOnly: true },
    { command: 'setname', aliases: ['gc-rename'], category: 'Manajemen grup', icon: '👥', description: 'Ubah nama grup.', groupOnly: true },
    { command: 'add', aliases: ['gc-add'], category: 'Manajemen grup', icon: '👥', description: 'Tambahkan anggota ke grup.', groupOnly: true },
    { command: 'kick', aliases: ['gc-kick', 'tendang'], category: 'Manajemen grup', icon: '👥', description: 'Keluarkan anggota dari grup.', groupOnly: true },
    { command: 'promote', aliases: ['gc-promote'], category: 'Manajemen grup', icon: '👥', description: 'Jadikan anggota sebagai admin.', groupOnly: true },
    { command: 'demote', aliases: ['gc-demote'], category: 'Manajemen grup', icon: '👥', description: 'Turunkan admin menjadi anggota.', groupOnly: true },
    { command: 'delete', aliases: ['del'], category: 'Manajemen grup', icon: '👥', description: 'Hapus pesan yang dibalas.', groupOnly: true },
    { command: 'join', category: 'Manajemen grup', icon: '🔗', description: 'Gabungkan bot ke grup dari tautan.' },
  ],
  commands: [...groupCommands, 'join'],
  requiresGroupMetadata: groupCommands,
  async handle(context, services) {
    if (!services.groupVM) return null;
    const text = await services.groupVM.handle(context);
    return text === null ? null : { isMenu: true, menuText: text };
  },
};

export default plugin;
