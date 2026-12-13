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

const plugin: CommandPlugin = {
  name: 'group-management',
  menu: [
    { commands: ['close', 'gc-close', 'groupclose'], category: 'Manajemen grup', summary: 'Tutup grup untuk anggota.' },
    { commands: ['open', 'gc-open', 'groupopen'], category: 'Manajemen grup', summary: 'Buka grup untuk anggota.' },
    { commands: ['lock', 'gc-lock'], category: 'Manajemen grup', summary: 'Kunci pengaturan grup.' },
    { commands: ['unlock', 'gc-unlock'], category: 'Manajemen grup', summary: 'Buka kunci pengaturan grup.' },
    { commands: ['groupinfo', 'gc-info'], category: 'Manajemen grup', summary: 'Tampilkan informasi grup.' },
    { commands: ['getlink', 'gc-link', 'grouplink'], category: 'Manajemen grup', summary: 'Tampilkan tautan undangan grup.' },
    { commands: ['resetlink', 'gc-reset'], category: 'Manajemen grup', summary: 'Buat ulang tautan undangan grup.' },
    { commands: ['setdesc', 'gc-desc'], category: 'Manajemen grup', summary: 'Ubah deskripsi grup.' },
    { commands: ['setname', 'gc-rename'], category: 'Manajemen grup', summary: 'Ubah nama grup.' },
    { commands: ['add', 'gc-add'], category: 'Manajemen grup', summary: 'Tambahkan anggota ke grup.' },
    { commands: ['kick', 'gc-kick', 'tendang'], category: 'Manajemen grup', summary: 'Keluarkan anggota dari grup.' },
    { commands: ['promote', 'gc-promote'], category: 'Manajemen grup', summary: 'Jadikan anggota sebagai admin.' },
    { commands: ['demote', 'gc-demote'], category: 'Manajemen grup', summary: 'Turunkan admin menjadi anggota.' },
    { commands: ['delete', 'del'], category: 'Manajemen grup', summary: 'Hapus pesan yang dibalas.' },
    { commands: ['join'], category: 'Manajemen grup', summary: 'Gabungkan bot ke grup dari tautan.' },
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
