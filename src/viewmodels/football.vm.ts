import {
  FootballService,
  FootballServiceError,
  footballService,
  type FootballMatch,
  type FootballStanding,
} from '../models/football.service.js';

const SOURCE_NOTE = 'Sumber: ESPN Soccer';
const SUPPORTED_LEAGUES = 'epl, laliga, seriea, bundesliga, ligue1, ucl, uel, liga1';
const MAX_MATCHES = 15;

function cleanTeamName(name: string, maxLength = 21): string {
  return name.length > maxLength ? `${name.slice(0, maxLength - 1)}…` : name;
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

function matchStatus(match: FootballMatch): string {
  if (match.state === 'in') {
    const clock = match.displayClock || match.statusDetail || 'LIVE';
    return `🔴 LIVE ${clock}`;
  }
  if (match.state === 'post') return 'FT';
  return 'JADWAL';
}

export class FootballViewModel {
  constructor(private readonly service: FootballService = footballService) {}

  async handleCommand(command: string, args: readonly string[] = []): Promise<string> {
    const normalizedCommand = command.toLowerCase();
    const input = args.join(' ').trim();

    try {
      if (normalizedCommand === 'bola') return await this.handleBola(input);
      if (normalizedCommand === 'klasemen') return await this.renderStandings(input || 'epl');
      if (normalizedCommand === 'jadwalbola' || normalizedCommand === 'skorbola') {
        return await this.renderScoreboard(input || 'epl');
      }
      return this.withSource(`Perintah sepak bola tidak dikenal: .${command}`);
    } catch (error) {
      if (error instanceof FootballServiceError) return this.withSource(`⚠️ ${error.message}`);
      throw error;
    }
  }

  private async handleBola(input: string): Promise<string> {
    if (!input) {
      return this.withSource(
        `⚽ *Info Sepak Bola*\n` +
        `• .klasemen [liga]\n` +
        `• .jadwalbola [liga] atau .skorbola [liga]\n` +
        `• .bola klasemen <liga>\n` +
        `• .bola jadwal <liga> / .bola skor <liga>\n` +
        `• .bola <liga> — ringkasan skor dan 5 besar\n\n` +
        `Liga: ${SUPPORTED_LEAGUES}`
      );
    }

    const [subcommand, ...rest] = input.split(/\s+/);
    const normalizedSubcommand = subcommand!.toLowerCase();
    if (normalizedSubcommand === 'klasemen') {
      return this.renderStandings(rest.join(' ') || 'epl');
    }
    if (normalizedSubcommand === 'jadwal' || normalizedSubcommand === 'skor') {
      return this.renderScoreboard(rest.join(' ') || 'epl');
    }

    const league = input;
    const [scoreboard, standings] = await Promise.all([
      this.service.getScoreboard(league),
      this.service.getStandings(league),
    ]);
    return this.withSource(
      `⚽ *${scoreboard.league.name} — Ringkasan*\n\n` +
      `${this.formatMatches(scoreboard.matches)}\n\n` +
      `*5 Besar Klasemen*\n${this.formatStandingRows(
        [...standings.entries]
          .sort((left, right) =>
            right.points - left.points ||
            right.pointDifferential - left.pointDifferential ||
            left.rank - right.rank
          )
          .slice(0, 5)
      )}`
    );
  }

  private async renderStandings(leagueQuery: string): Promise<string> {
    const standings = await this.service.getStandings(leagueQuery);
    const groupNames = [...new Set(standings.entries.map((entry) => entry.group).filter(Boolean))];
    const grouped = groupNames.length > 1;
    const rows = grouped
      ? groupNames.flatMap((group) => [
        `\n*${group}*`,
        this.formatStandingRows(standings.entries.filter((entry) => entry.group === group)),
      ]).join('\n')
      : this.formatStandingRows(standings.entries);

    return this.withSource(
      `🏆 *Klasemen ${standings.league.name}*\n` +
      'No Klub                 M  M/S/K  SG  Poin\n' +
      `${rows}`
    );
  }

  private formatStandingRows(entries: readonly FootballStanding[]): string {
    if (entries.length === 0) return 'Data klasemen belum tersedia.';
    return entries.map((entry) => {
      const position = String(entry.rank || 0).padStart(2, ' ');
      const team = cleanTeamName(entry.team).padEnd(21, ' ');
      const games = String(entry.gamesPlayed).padStart(2, ' ');
      const record = `${entry.wins}/${entry.ties}/${entry.losses}`;
      const goalDifference = signed(entry.pointDifferential).padStart(3, ' ');
      return `${position} ${team} ${games} ${record.padEnd(7, ' ')} ${goalDifference} ${entry.points}`;
    }).join('\n');
  }

  private async renderScoreboard(leagueQuery: string): Promise<string> {
    const scoreboard = await this.service.getScoreboard(leagueQuery);
    return this.withSource(
      `⚽ *Jadwal & Skor ${scoreboard.league.name}*\n\n${this.formatMatches(scoreboard.matches)}`
    );
  }

  private formatMatches(matches: readonly FootballMatch[]): string {
    if (matches.length === 0) return 'Belum ada jadwal atau hasil pertandingan terbaru.';
    return matches.slice(0, MAX_MATCHES).map((match) => {
      const score = match.state === 'scheduled'
        ? 'vs'
        : `${match.homeScore || '0'} - ${match.awayScore || '0'}`;
      return `${matchStatus(match)} • ${match.kickoffWib}\n` +
        `${cleanTeamName(match.homeTeam)} ${score} ${cleanTeamName(match.awayTeam)}`;
    }).join('\n\n');
  }

  private withSource(message: string): string {
    return `${message}\n\n${SOURCE_NOTE}`;
  }
}

export const footballViewModel = new FootballViewModel();
