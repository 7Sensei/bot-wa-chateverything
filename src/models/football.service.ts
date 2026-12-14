const ESPN_SITE_API = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const ESPN_V2_API = 'https://site.api.espn.com/apis/v2/sports/soccer';
const SCOREBOARD_CACHE_TTL_MS = 5 * 60 * 1000;
const STANDINGS_CACHE_TTL_MS = 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;

const LEAGUES = {
  epl: { slug: 'eng.1', name: 'Premier League' },
  laliga: { slug: 'esp.1', name: 'La Liga' },
  seriea: { slug: 'ita.1', name: 'Serie A' },
  bundesliga: { slug: 'ger.1', name: 'Bundesliga' },
  ligue1: { slug: 'fra.1', name: 'Ligue 1' },
  ucl: { slug: 'uefa.champions', name: 'UEFA Champions League' },
  uel: { slug: 'uefa.europa', name: 'UEFA Europa League' },
  liga1: { slug: 'idn.1', name: 'Liga 1 Indonesia' },
  pildun: { slug: 'fifa.world', name: 'FIFA World Cup' },
} as const;

export type FootballLeagueCode = keyof typeof LEAGUES;

const LEAGUE_ALIASES: Readonly<Record<string, FootballLeagueCode>> = {
  epl: 'epl',
  'premier league': 'epl',
  inggris: 'epl',
  laliga: 'laliga',
  'la liga': 'laliga',
  spanyol: 'laliga',
  seriea: 'seriea',
  'serie a': 'seriea',
  italia: 'seriea',
  bundesliga: 'bundesliga',
  jerman: 'bundesliga',
  ligue1: 'ligue1',
  'ligue 1': 'ligue1',
  prancis: 'ligue1',
  ucl: 'ucl',
  champions: 'ucl',
  'champions league': 'ucl',
  uel: 'uel',
  europa: 'uel',
  'europa league': 'uel',
  liga1: 'liga1',
  'liga 1': 'liga1',
  indonesia: 'liga1',
  bri: 'liga1',
  pildun: 'pildun',
  worldcup: 'pildun',
  'world cup': 'pildun',
};

export interface FootballLeague {
  code: FootballLeagueCode;
  slug: string;
  name: string;
}

export interface FootballStanding {
  group: string;
  rank: number;
  team: string;
  shortName?: string;
  abbreviation?: string;
  gamesPlayed: number;
  wins: number;
  ties: number;
  losses: number;
  pointDifferential: number;
  points: number;
}

export type FootballMatchState = 'scheduled' | 'in' | 'post';

export interface FootballMatch {
  id: string;
  homeTeam: string;
  awayTeam: string;
  homeShortName?: string;
  homeAbbreviation?: string;
  awayShortName?: string;
  awayAbbreviation?: string;
  homeScore: string;
  awayScore: string;
  state: FootballMatchState;
  statusDetail: string;
  displayClock: string;
  kickoffWib: string;
  kickoffTimestamp: number;
}

export interface FootballStandings {
  league: FootballLeague;
  groups: string[];
  entries: FootballStanding[];
}

export interface FootballScoreboard {
  league: FootballLeague;
  matches: FootballMatch[];
}

export interface FootballServiceOptions {
  fetcher?: typeof fetch;
  now?: () => number;
  timeoutMs?: number;
}

export type FootballServiceErrorCode =
  | 'bad-request'
  | 'not-found'
  | 'rate-limited'
  | 'server-error'
  | 'http-error'
  | 'network-error'
  | 'invalid-response'
  | 'league-not-found';

export class FootballServiceError extends Error {
  constructor(
    readonly code: FootballServiceErrorCode,
    message: string,
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = 'FootballServiceError';
  }
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

function numeric(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeLeagueQuery(value: string): string {
  return value
    .toLocaleLowerCase('id-ID')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function resolveFootballLeague(query: string): FootballLeague | null {
  const code = LEAGUE_ALIASES[normalizeLeagueQuery(query)];
  if (!code) return null;
  const league = LEAGUES[code];
  return { code, ...league };
}

function statValue(stats: unknown, name: string): number {
  if (!Array.isArray(stats)) return 0;
  const stat = stats.find((entry) =>
    isRecord(entry) && (entry.name === name || entry.type === name)
  );
  if (!isRecord(stat)) return 0;
  const value = numeric(stat.value) ?? numeric(stat.displayValue);
  return value ?? 0;
}

function parseStandingEntry(value: unknown, group: string): FootballStanding {
  if (!isRecord(value) || !isRecord(value.team)) {
    throw new FootballServiceError('invalid-response', 'Format entri klasemen ESPN tidak valid.');
  }
  const team = text(value.team.displayName) || text(value.team.name);
  if (!team) {
    throw new FootballServiceError('invalid-response', 'Nama tim tidak tersedia pada klasemen ESPN.');
  }
  const note = isRecord(value.note) ? value.note : {};
  const rank = numeric(note.rank) ?? statValue(value.stats, 'rank');
  const shortName = text(value.team.shortDisplayName);
  const abbreviation = text(value.team.abbreviation);
  return {
    group,
    rank: rank || 0,
    team,
    ...(shortName ? { shortName } : {}),
    ...(abbreviation ? { abbreviation } : {}),
    gamesPlayed: statValue(value.stats, 'gamesPlayed'),
    wins: statValue(value.stats, 'wins'),
    ties: statValue(value.stats, 'ties'),
    losses: statValue(value.stats, 'losses'),
    pointDifferential: statValue(value.stats, 'pointDifferential'),
    points: statValue(value.stats, 'points'),
  };
}

function parseStandings(payload: unknown, league: FootballLeague): FootballStandings {
  if (!isRecord(payload)) {
    throw new FootballServiceError('invalid-response', 'Respons klasemen ESPN bukan objek JSON.');
  }

  const groups: { name: string; entries: FootballStanding[] }[] = [];
  if (Array.isArray(payload.children)) {
    for (const child of payload.children) {
      if (!isRecord(child)) continue;
      const standings = isRecord(child.standings) ? child.standings : {};
      if (!Array.isArray(standings.entries)) continue;
      const groupName = text(child.name) || text(child.abbreviation) || '';
      groups.push({
        name: groupName,
        entries: standings.entries.map((entry) => parseStandingEntry(entry, groupName)),
      });
    }
  }

  if (groups.length === 0 && isRecord(payload.standings) && Array.isArray(payload.standings.entries)) {
    groups.push({
      name: '',
      entries: payload.standings.entries.map((entry) => parseStandingEntry(entry, '')),
    });
  }
  if (groups.length === 0) {
    throw new FootballServiceError('invalid-response', 'ESPN tidak mengirimkan data klasemen yang dikenali.');
  }

  return {
    league,
    groups: groups.map(({ name }) => name).filter(Boolean),
    entries: groups.flatMap(({ entries }) => entries),
  };
}

function formatWib(isoDate: string): string {
  const timestamp = Date.parse(isoDate);
  if (!Number.isFinite(timestamp)) {
    throw new FootballServiceError('invalid-response', 'Waktu pertandingan ESPN tidak valid.');
  }
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(timestamp);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value || '';
  return `${part('weekday')}, ${part('day')} ${part('month')} ${part('year')} ${part('hour')}:${part('minute')} WIB`;
}

function parseScoreboard(payload: unknown, league: FootballLeague): FootballScoreboard {
  if (!isRecord(payload) || !Array.isArray(payload.events)) {
    throw new FootballServiceError('invalid-response', 'Respons scoreboard ESPN tidak memiliki daftar pertandingan.');
  }

  const matches: FootballMatch[] = [];
  for (const event of payload.events) {
    if (!isRecord(event) || !Array.isArray(event.competitions)) continue;
    const competition = event.competitions.find(isRecord);
    if (!competition || !Array.isArray(competition.competitors)) continue;

    const home = competition.competitors.find(
      (competitor) => isRecord(competitor) && competitor.homeAway === 'home'
    );
    const away = competition.competitors.find(
      (competitor) => isRecord(competitor) && competitor.homeAway === 'away'
    );
    if (!isRecord(home) || !isRecord(away) || !isRecord(home.team) || !isRecord(away.team)) continue;

    const status = isRecord(competition.status) ? competition.status : {};
    const statusType = isRecord(status.type) ? status.type : {};
    const rawState = text(statusType.state);
    const state: FootballMatchState =
      rawState === 'in' || rawState === 'post' ? rawState : 'scheduled';
    const kickoff = text(competition.date) || text(competition.startDate) || text(event.date);
    const timestamp = Date.parse(kickoff);
    if (!Number.isFinite(timestamp)) continue;

    matches.push({
      id: text(event.id) || text(competition.id) || `${kickoff}-${text(home.team.displayName)}`,
      homeTeam: text(home.team.displayName) || text(home.team.name) || 'Tuan rumah',
      awayTeam: text(away.team.displayName) || text(away.team.name) || 'Tim tamu',
      ...(text(home.team.shortDisplayName)
        ? { homeShortName: text(home.team.shortDisplayName) }
        : {}),
      ...(text(home.team.abbreviation)
        ? { homeAbbreviation: text(home.team.abbreviation) }
        : {}),
      ...(text(away.team.shortDisplayName)
        ? { awayShortName: text(away.team.shortDisplayName) }
        : {}),
      ...(text(away.team.abbreviation)
        ? { awayAbbreviation: text(away.team.abbreviation) }
        : {}),
      homeScore: text(home.score),
      awayScore: text(away.score),
      state,
      statusDetail: text(statusType.detail) || text(statusType.description) || '',
      displayClock: text(status.displayClock),
      kickoffWib: formatWib(kickoff),
      kickoffTimestamp: timestamp,
    });
  }

  matches.sort((left, right) => left.kickoffTimestamp - right.kickoffTimestamp);
  return { league, matches };
}

export class FootballService {
  private readonly fetcher: typeof fetch;
  private readonly now: () => number;
  private readonly timeoutMs: number;
  private readonly scoreboardCache = new Map<string, CacheEntry<FootballScoreboard>>();
  private readonly standingsCache = new Map<string, CacheEntry<FootballStandings>>();
  private readonly pending = new Map<string, Promise<unknown>>();

  constructor(options: FootballServiceOptions = {}) {
    this.fetcher = options.fetcher || fetch;
    this.now = options.now || Date.now;
    this.timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  }

  resolveLeague(query: string): FootballLeague {
    const league = resolveFootballLeague(query);
    if (!league) {
      throw new FootballServiceError(
        'league-not-found',
        `Liga "${query.trim()}" tidak dikenali. Coba epl, laliga, seriea, bundesliga, ligue1, ucl, uel, liga1, atau pildun.`
      );
    }
    return league;
  }

  async getStandings(leagueQuery: string): Promise<FootballStandings> {
    const league = this.resolveLeague(leagueQuery);
    const cached = this.getCached(this.standingsCache, league.slug);
    if (cached) return cached;

    return this.fetchCached(
      `standings:${league.slug}`,
      this.standingsCache,
      league.slug,
      STANDINGS_CACHE_TTL_MS,
      `${ESPN_V2_API}/${league.slug}/standings`,
      (payload) => parseStandings(payload, league)
    );
  }

  async getScoreboard(
    leagueQuery: string,
    dateYYYYMMDD?: string
  ): Promise<FootballScoreboard> {
    const league = this.resolveLeague(leagueQuery);
    if (dateYYYYMMDD && !/^\d{8}$/.test(dateYYYYMMDD)) {
      throw new FootballServiceError('bad-request', 'Tanggal pertandingan harus berformat YYYYMMDD.');
    }
    const cacheKey = `${league.slug}:${dateYYYYMMDD || 'current'}`;
    const cached = this.getCached(this.scoreboardCache, cacheKey);
    if (cached) return cached;
    const url = new URL(`${ESPN_SITE_API}/${league.slug}/scoreboard`);
    if (dateYYYYMMDD) url.searchParams.set('dates', dateYYYYMMDD);

    return this.fetchCached(
      `scoreboard:${cacheKey}`,
      this.scoreboardCache,
      cacheKey,
      SCOREBOARD_CACHE_TTL_MS,
      url.toString(),
      (payload) => parseScoreboard(payload, league)
    );
  }

  private getCached<T>(cache: Map<string, CacheEntry<T>>, key: string): T | undefined {
    const cached = cache.get(key);
    if (!cached) return undefined;
    if (cached.expiresAt <= this.now()) {
      cache.delete(key);
      return undefined;
    }
    return cached.value;
  }

  private async fetchCached<T>(
    pendingKey: string,
    cache: Map<string, CacheEntry<T>>,
    cacheKey: string,
    ttlMs: number,
    url: string,
    parse: (payload: unknown) => T
  ): Promise<T> {
    const pending = this.pending.get(pendingKey);
    if (pending) return pending as Promise<T>;

    const request = this.getJson(url)
      .then(parse)
      .then((value) => {
        cache.set(cacheKey, { value, expiresAt: this.now() + ttlMs });
        return value;
      })
      .finally(() => {
        this.pending.delete(pendingKey);
      });
    this.pending.set(pendingKey, request);
    return request;
  }

  private async getJson(url: string): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetcher(url, { signal: AbortSignal.timeout(this.timeoutMs) });
    } catch (error) {
      const isTimeout = error instanceof Error && error.name === 'TimeoutError';
      throw new FootballServiceError(
        'network-error',
        isTimeout
          ? 'Permintaan ke ESPN terlalu lama (timeout). Coba lagi nanti.'
          : 'Tidak dapat terhubung ke ESPN Soccer. Periksa koneksi lalu coba lagi.',
        { cause: error }
      );
    }

    if (!response.ok) {
      const status = response.status;
      if (status === 400) {
        throw new FootballServiceError('bad-request', 'ESPN menolak format permintaan data sepak bola.');
      }
      if (status === 404) {
        throw new FootballServiceError('not-found', 'Data liga atau pertandingan tidak ditemukan di ESPN.');
      }
      if (status === 429) {
        throw new FootballServiceError('rate-limited', 'ESPN membatasi permintaan. Silakan coba beberapa saat lagi.');
      }
      if (status >= 500) {
        throw new FootballServiceError('server-error', 'Layanan ESPN sedang bermasalah. Coba lagi nanti.');
      }
      throw new FootballServiceError('http-error', `ESPN merespons HTTP ${status}.`);
    }

    try {
      return await response.json() as unknown;
    } catch (error) {
      throw new FootballServiceError(
        'invalid-response',
        'ESPN mengirim respons yang bukan JSON valid.',
        { cause: error }
      );
    }
  }
}

export const footballService = new FootballService();
