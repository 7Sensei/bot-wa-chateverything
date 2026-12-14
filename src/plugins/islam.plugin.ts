import type { CommandPlugin } from './plugin.types.js';

const SHOLAT_COMMANDS = new Set(['sholat', 'jadwalsholat', 'imsak']);
const QURAN_COMMANDS = new Set(['quran', 'alquran', 'ayat', 'surat', 'surah']);
const HADIS_COMMANDS = new Set(['hadis', 'hadits']);
const HUSNA_COMMANDS = new Set(['husna', 'asmaulhusna']);
const HIJRIAH_COMMANDS = new Set(['hijriah', 'kalender', 'hijri']);
const KIBLAT_COMMANDS = new Set(['kiblat', 'qibla']);
const PARENT_COMMANDS = new Set(['islam', 'muslim', 'islami']);

const plugin: CommandPlugin = {
  name: 'islam',
  menuEntries: [
    {
      command: 'islam',
      aliases: ['muslim', 'islami'],
      category: 'Islami & Ibadah (MyQuran)',
      icon: '🕌',
      description: 'Buka pusat panduan fitur Islami dan ibadah.',
    },
    {
      command: 'sholat',
      aliases: ['jadwalsholat', 'imsak'],
      category: 'Islami & Ibadah (MyQuran)',
      icon: '🕌',
      description: 'Cek jadwal sholat dan zona waktu.',
    },
    {
      command: 'quran',
      aliases: ['alquran', 'ayat', 'surat', 'surah'],
      category: 'Islami & Ibadah (MyQuran)',
      icon: '📖',
      description: 'Baca ayat Al-Qur’an dan tafsir.',
    },
    {
      command: 'hadis',
      aliases: ['hadits'],
      category: 'Islami & Ibadah (MyQuran)',
      icon: '📜',
      description: 'Cari hadis dan tampilkan detailnya.',
    },
    {
      command: 'arbain',
      category: 'Islami & Ibadah (MyQuran)',
      icon: '📿',
      description: 'Baca Hadis Arbain Nawawi.',
    },
    {
      command: 'husna',
      aliases: ['asmaulhusna'],
      category: 'Islami & Ibadah (MyQuran)',
      icon: '✨',
      description: 'Lihat Asmaul Husna.',
    },
    {
      command: 'hijriah',
      aliases: ['kalender', 'hijri'],
      category: 'Islami & Ibadah (MyQuran)',
      icon: '🗓️',
      description: 'Lihat atau konversi kalender Hijriah.',
    },
    {
      command: 'kiblat',
      aliases: ['qibla'],
      category: 'Islami & Ibadah (MyQuran)',
      icon: '🧭',
      description: 'Hitung arah kiblat berdasarkan lokasi atau koordinat.',
    },
  ],
  commands: [
    'islam',
    'muslim',
    'islami',
    'sholat',
    'jadwalsholat',
    'imsak',
    'quran',
    'alquran',
    'ayat',
    'surat',
    'surah',
    'hadis',
    'hadits',
    'arbain',
    'husna',
    'asmaulhusna',
    'hijriah',
    'kalender',
    'hijri',
    'kiblat',
    'qibla',
  ],
  async handle(context, services) {
    const command = context.command.toLowerCase();
    const args = context.args.join(' ').trim();
    let input: string;

    if (PARENT_COMMANDS.has(command)) {
      input = args;
    } else if (SHOLAT_COMMANDS.has(command)) {
      input = `sholat ${args}`.trim();
    } else if (QURAN_COMMANDS.has(command)) {
      input = `quran ${args}`.trim();
    } else if (HADIS_COMMANDS.has(command)) {
      input = `hadis ${args}`.trim();
    } else if (command === 'arbain') {
      input = `arbain ${args}`.trim();
    } else if (HUSNA_COMMANDS.has(command)) {
      input = `husna ${args}`.trim();
    } else if (HIJRIAH_COMMANDS.has(command)) {
      input = `hijriah ${args}`.trim();
    } else if (KIBLAT_COMMANDS.has(command)) {
      input = `kiblat ${args}`.trim();
    } else {
      return null;
    }

    const result = await services.islamVM.handleCommandResult(input);
    return {
      isMenu: true,
      menuText: result.text,
      ...(result.imageUrl ? { imageUrl: result.imageUrl } : {}),
    };
  },
};

export default plugin;
