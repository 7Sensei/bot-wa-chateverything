import type { PluginMenuEntry } from '../plugins/plugin.types.js';

interface MenuCommandEntry {
  commands: readonly string[];
  icon?: string;
  summary: string;
}

interface MenuGroup {
  title: string;
  entries: MenuCommandEntry[];
}

const CORE_MENU_GROUPS: readonly MenuGroup[] = [
  {
    title: 'Stiker dan media',
    entries: [
      { commands: ['s', 'stiker', 'sticker'], icon: '🖼️', summary: 'Ubah gambar atau video menjadi stiker.' },
      { commands: ['scrop', 'stikercrop'], icon: '🖼️', summary: 'Buat stiker dengan crop penuh.' },
      { commands: ['toimg', 'img'], icon: '📷', summary: 'Ubah stiker statis menjadi gambar.' },
      { commands: ['som', 'ss', 'soundsticker'], icon: '🔊', summary: 'Ubah video menjadi stiker bersuara.' },
    ],
  },
  {
    title: 'Audio',
    entries: [
      { commands: ['audio', 'mp3', 'tomp3', 'potong', 'trim'], icon: '🎵', summary: 'Ekstrak atau potong audio.' },
      { commands: ['vn', 'voicenote', 'ptt'], icon: '🎙️', summary: 'Ubah audio atau video menjadi voice note.' },
    ],
  },
  {
    title: 'Game dan trivia',
    entries: [
      { commands: ['jawab'], icon: '🏳️', summary: 'Menyerah pada sesi tebak gambar.' },
      { commands: ['tebak'], icon: '🎯', summary: 'Mulai tebak gambar atau pilih level.' },
      { commands: ['petunjuk'], icon: '💡', summary: 'Minta petunjuk tebak gambar.' },
      { commands: ['ttt', 'tictactoe'], icon: '⭕', summary: 'Main Tic-Tac-Toe.' },
      { commands: ['hangman'], icon: '🪢', summary: 'Mulai permainan Hangman.' },
      { commands: ['guess', 'tebak-huruf'], icon: '🎯', summary: 'Tebak huruf dalam Hangman.' },
      { commands: ['bomb', 'bom'], icon: '💣', summary: 'Main permainan bom.' },
    ],
  },
  {
    title: 'Utilitas bot',
    entries: [
      { commands: ['menu'], icon: '📋', summary: 'Tampilkan daftar fitur dan command.' },
      { commands: ['help', 'bantuan'], icon: '❓', summary: 'Tampilkan panduan penggunaan bot.' },
      { commands: ['id'], icon: '🆔', summary: 'Tampilkan ID chat.' },
      { commands: ['status'], icon: '📶', summary: 'Tampilkan status bot.' },
      { commands: ['ping'], icon: '🏓', summary: 'Ukur respons bot.' },
    ],
  },
  {
    title: 'Moderasi dan pengaturan',
    entries: [
      { commands: ['ban', 'unban'], icon: '🚫', summary: 'Blokir atau pulihkan akses pengguna.' },
      { commands: ['mod'], icon: '🛡️', summary: 'Tambah atau hapus moderator.' },
      { commands: ['mode'], icon: '⚙️', summary: 'Atur mode penggunaan bot.' },
      { commands: ['welcome'], icon: '👋', summary: 'Atur pesan masuk dan keluar grup.' },
    ],
  },
];

const COMMAND_ICON_GROUPS: ReadonlyArray<readonly [string, string]> = [
  ['⚔️', 'adventure berburu hunt duel topberburu'],
  ['🕵️', 'amongus au impostor vote tuduh'],
  ['⏰', 'autosholat autoadzan'],
  ['🌦️', 'bmkg cuaca prakiraancuaca nowcast peringatancuaca'],
  ['🌋', 'gempa infogempa'],
  ['🎲', 'cekgila gila cekkhodam jodoh cekjodoh cekbucin ceksultan ceksabar apakah kapan'],
  ['🛒', 'sembako pangan hargapangan het'],
  ['⛽️', 'bbm'],
  ['🛵', 'ojol tarifojol'],
  ['📮', 'kodepos pos postal cekkodepos'],
  ['💼', 'ump umk umr upah'],
  ['🏖️', 'libur harilibur tanggalmerah cuti'],
  ['💰', 'crypto koin coin'],
  ['💱', 'kurs valas'],
  ['🐙', 'ghstalk stalkgithub githubstalk cekgh'],
  ['🎬', 'tmdb film movie series'],
  ['🎌', 'anime mal animeinfo animedetail topanime seasonal manga mangainfo mangadetail topmanga'],
  ['🔥', 'ff freefire cekff'],
  ['🎮', 'steam'],
  ['🃏', 'tcg card kartu'],
  ['🧠', 'trivia'],
  ['🎯', 'tebak guess tebak-huruf'],
  ['🎣', 'mancing pancing fishing topmancing tasikan'],
  ['🔴', 'c4 connect4 empatsebaris'],
  ['✊️', 'suit rps janken'],
  ['🔤', 'susunkata acakata'],
  ['😂', 'hilih mock spongebob roast gombal pantun siapa'],
  ['🚿', 'mandi'],
  ['👥', 'close gc-close groupclose open gc-open groupopen lock gc-lock unlock gc-unlock groupinfo gc-info setdesc gc-desc setname gc-rename add gc-add kick gc-kick tendang promote gc-promote demote gc-demote delete del group'],
  ['🔗', 'getlink gc-link grouplink resetlink gc-reset join'],
  ['📢', 'tagall'],
  ['👻', 'hidetag'],
  ['🕌', 'islam muslim islami sholat jadwalsholat imsak'],
  ['📖', 'quran alquran ayat surat surah'],
  ['📜', 'hadis hadits'],
  ['📿', 'arbain'],
  ['✨', 'husna asmaulhusna'],
  ['🗓️', 'hijriah kalender hijri'],
  ['🧭', 'kiblat qibla'],
  ['🏷️', 'exif setwm setmeta'],
  ['🎵', 'tomp3 audio mp3 potong trim'],
  ['🎙️', 'vn voicenote ptt'],
  ['🖼️', 's stiker sticker scrop stikercrop'],
  ['📷', 'toimg img'],
  ['🔊', 'som ss soundsticker'],
  ['💡', 'petunjuk'],
  ['⭕', 'ttt tictactoe'],
  ['🪢', 'hangman'],
  ['💣', 'bomb bom'],
  ['📋', 'menu'],
  ['❓', 'help bantuan'],
  ['🆔', 'id'],
  ['📶', 'status'],
  ['🏓', 'ping'],
  ['🚫', 'ban unban'],
  ['🛡️', 'mod'],
  ['⚙️', 'mode'],
  ['👋', 'welcome'],
];

const COMMAND_ICONS: ReadonlyMap<string, string> = new Map(
  COMMAND_ICON_GROUPS.flatMap(([icon, commands]) =>
    commands.split(' ').map((command): [string, string] => [command, icon])
  )
);

const CATEGORY_ICONS: Readonly<Record<string, string>> = {
  'Stiker dan media': '🖼️',
  Audio: '🎵',
  'Game dan trivia': '🧠',
  'Hiburan & Fun': '😂',
  'Olahraga & Sepak Bola': '⚽',
  'Cuaca & Gempa (BMKG)': '🌦️',
  'Islami & Ibadah (MyQuran)': '🕌',
  'Film & Serial (TMDB)': '🎬',
  MyAnimeList: '🎌',
  'Manajemen grup': '👥',
  'Layanan Publik & Wilayah': '📮',
  GitHub: '🐙',
  'Trading Card Game (TCG)': '🃏',
  Steam: '🎮',
  Kripto: '💰',
  'Nilai tukar': '💱',
  'Hari Libur & Kalender (.libur)': '🏖️',
  'Plugin tambahan': '🧩',
};

export type MenuContent = { messages: string[] } | null;

function getEntryIcon(entry: Pick<PluginMenuEntry, 'command' | 'aliases' | 'category' | 'icon'>): string {
  if (entry.icon?.trim()) return entry.icon.trim();
  for (const command of [entry.command, ...(entry.aliases ?? [])]) {
    const icon = COMMAND_ICONS.get(command.toLowerCase());
    if (icon) return icon;
  }
  return CATEGORY_ICONS[entry.category] || '✨';
}

function getActiveGroups(
  pluginCommands: readonly string[],
  pluginMenuEntries: readonly PluginMenuEntry[] = []
): MenuGroup[] {
  const activeCommands = new Set(pluginCommands.map((command) => command.toLowerCase()));
  const groups = CORE_MENU_GROUPS.map((group) => ({
    title: group.title,
    entries: [...group.entries],
  }));
  const groupsByTitle = new Map(groups.map((group) => [group.title, group]));
  const categorizedCommands = new Set<string>();

  for (const entry of pluginMenuEntries) {
    const commands = [entry.command, ...(entry.aliases ?? [])].filter((command) => {
      const normalized = command.toLowerCase();
      if (!activeCommands.has(normalized) ||
        categorizedCommands.has(normalized)) {
        return false;
      }
      categorizedCommands.add(normalized);
      return true;
    });
    if (commands.length === 0) continue;

    const group = groupsByTitle.get(entry.category);
    const summary = entry.usage
      ? `${entry.description} (${entry.usage})`
      : entry.description;
    const menuEntry = { commands, summary, icon: getEntryIcon(entry) };
    if (group) {
      group.entries = [...group.entries, menuEntry];
    } else {
      const newGroup: MenuGroup = { title: entry.category, entries: [menuEntry] };
      groups.push(newGroup);
      groupsByTitle.set(entry.category, newGroup);
    }
  }

  const extraCommands = [...activeCommands]
    .filter((command) => !categorizedCommands.has(command))
    .sort();
  if (extraCommands.length > 0) {
    const extraGroup = groupsByTitle.get('Plugin tambahan');
    const entries = extraCommands.map((command) => ({
      commands: [command],
      icon: getEntryIcon({ command, category: 'Plugin tambahan' }),
      summary: 'Command dari plugin tambahan.',
    }));
    if (extraGroup) {
      extraGroup.entries = [...extraGroup.entries, ...entries];
    } else {
      groups.push({ title: 'Plugin tambahan', entries });
    }
  }

  return groups.filter((group) => group.entries.length > 0);
}

function formatCommands(commands: readonly string[], prefix: string): string {
  return commands.map((command) => `\`${prefix}${command}\``).join(' / ');
}

function splitLines(lines: readonly string[], maxLength = 3000): string[] {
  const chunks: string[] = [];
  let currentLines: string[] = [];
  let currentLength = 0;

  for (const line of lines) {
    const lineLength = line.length + (currentLines.length > 0 ? 1 : 0);
    if (currentLines.length > 0 && currentLength + lineLength > maxLength) {
      chunks.push(currentLines.join('\n'));
      currentLines = [];
      currentLength = 0;
    }
    currentLines.push(line);
    currentLength += line.length + (currentLines.length > 1 ? 1 : 0);
  }
  if (currentLines.length > 0) chunks.push(currentLines.join('\n'));

  if (chunks.length === 1 && lines.length > 1) {
    const midpoint = Math.ceil(lines.length / 2);
    chunks.splice(0, 1, lines.slice(0, midpoint).join('\n'), lines.slice(midpoint).join('\n'));
  }
  return chunks.filter(Boolean);
}

export function buildMenuMessages(
  mode: string | undefined,
  prefix: string,
  pluginCommands: readonly string[],
  pluginMenuEntries: readonly PluginMenuEntry[] = []
): MenuContent {
  const groups = getActiveGroups(pluginCommands, pluginMenuEntries);

  if (mode === undefined) {
    return {
      messages: [
        [
          '🤖 *Fitur bot*',
          ...groups.map((group) => `• ${group.title}`),
        ].join('\n'),
      ],
    };
  }

  if (mode === 'all') {
    return {
      messages: [
        [
          '📋 *Semua command bot*',
          ...groups.map((group) =>
            `\n*${group.title}*\n` +
            group.entries.map((entry) =>
              `• ${entry.icon || getEntryIcon({ command: entry.commands[0]!, category: group.title })} ${formatCommands(entry.commands, prefix)}`
            ).join('\n')
          ),
        ].join('\n'),
      ],
    };
  }

  if (mode !== 'alldetail') return null;

  const detailLines = groups.flatMap((group) => [
    `*${group.title}*`,
    ...group.entries.map(
      (entry) =>
        `• ${entry.icon || getEntryIcon({ command: entry.commands[0]!, category: group.title })} ${formatCommands(entry.commands, prefix)} — ${entry.summary}`
    ),
    '',
  ]);
  const chunks = splitLines(detailLines);
  return {
    messages: chunks.map(
      (chunk, index) =>
        `📖 *Semua command dan ringkasan (${index + 1}/${chunks.length})*\n\n${chunk}`
    ),
  };
}
