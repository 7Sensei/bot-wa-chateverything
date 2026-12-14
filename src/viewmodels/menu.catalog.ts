import type { PluginMenuEntry } from '../plugins/plugin.types.js';

interface MenuCommandEntry {
  commands: readonly string[];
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
      { commands: ['s', 'stiker', 'sticker'], summary: 'Ubah gambar atau video menjadi stiker.' },
      { commands: ['scrop', 'stikercrop'], summary: 'Buat stiker dengan crop penuh.' },
      { commands: ['toimg', 'img'], summary: 'Ubah stiker statis menjadi gambar.' },
      { commands: ['som', 'ss', 'soundsticker'], summary: 'Ubah video menjadi stiker bersuara.' },
    ],
  },
  {
    title: 'Audio',
    entries: [
      { commands: ['audio', 'mp3', 'potong', 'trim'], summary: 'Ekstrak atau potong audio.' },
      { commands: ['vn', 'voicenote', 'ptt'], summary: 'Ubah audio atau video menjadi voice note.' },
    ],
  },
  {
    title: 'Game dan trivia',
    entries: [
      { commands: ['ivan', 'trivia'], summary: 'Mulai sesi trivia.' },
      { commands: ['jawab'], summary: 'Menyerah pada sesi trivia atau tebak gambar.' },
      { commands: ['answer', 'jawaban'], summary: 'Kirim jawaban trivia.' },
      { commands: ['tebak'], summary: 'Mulai tebak gambar atau pilih level.' },
      { commands: ['petunjuk'], summary: 'Minta petunjuk tebak gambar.' },
      { commands: ['ttt', 'tictactoe'], summary: 'Main Tic-Tac-Toe.' },
      { commands: ['hangman'], summary: 'Mulai permainan Hangman.' },
      { commands: ['guess', 'tebak-huruf'], summary: 'Tebak huruf dalam Hangman.' },
      { commands: ['bomb', 'bom'], summary: 'Main permainan bom.' },
    ],
  },
  {
    title: 'Utilitas bot',
    entries: [
      { commands: ['menu', 'help', 'bantuan'], summary: 'Tampilkan daftar fitur dan command.' },
      { commands: ['id'], summary: 'Tampilkan ID chat.' },
      { commands: ['status', 'ping'], summary: 'Tampilkan status bot.' },
    ],
  },
  {
    title: 'Moderasi dan pengaturan',
    entries: [
      { commands: ['ban', 'unban'], summary: 'Blokir atau pulihkan akses pengguna.' },
      { commands: ['mod'], summary: 'Tambah atau hapus moderator.' },
      { commands: ['mode'], summary: 'Atur mode penggunaan bot.' },
      { commands: ['welcome'], summary: 'Atur pesan masuk dan keluar grup.' },
    ],
  },
];

const HIDDEN_MENU_COMMANDS = new Set(['ff', 'freefire', 'cekff']);

export type MenuContent = { messages: string[] } | null;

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
        HIDDEN_MENU_COMMANDS.has(normalized) ||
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
    const menuEntry = { commands, summary };
    if (group) {
      group.entries = [...group.entries, menuEntry];
    } else {
      const newGroup: MenuGroup = { title: entry.category, entries: [menuEntry] };
      groups.push(newGroup);
      groupsByTitle.set(entry.category, newGroup);
    }
  }

  const extraCommands = [...activeCommands]
    .filter((command) =>
      !categorizedCommands.has(command) && !HIDDEN_MENU_COMMANDS.has(command)
    )
    .sort();
  if (extraCommands.length > 0) {
    const extraGroup = groupsByTitle.get('Plugin tambahan');
    const entries = extraCommands.map((command) => ({
      commands: [command],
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
            group.entries.map((entry) => `• ${formatCommands(entry.commands, prefix)}`).join('\n')
          ),
        ].join('\n'),
      ],
    };
  }

  if (mode !== 'alldetail') return null;

  const detailLines = groups.flatMap((group) => [
    `*${group.title}*`,
    ...group.entries.map(
      (entry) => `• ${formatCommands(entry.commands, prefix)} — ${entry.summary}`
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
