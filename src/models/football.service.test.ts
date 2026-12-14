import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FootballService,
  FootballServiceError,
  resolveFootballLeague,
} from './football.service.js';

function standingsResponse() {
  const entry = (rank: number, team: string, wins: number, points: number) => ({
    team: {
      displayName: team,
      ...(team === 'Brighton & Hove Albion'
        ? { shortDisplayName: 'Brighton & Hove', abbreviation: 'BHA' }
        : {}),
    },
    stats: [
      { name: 'rank', value: rank },
      { name: 'gamesPlayed', value: 10 },
      { name: 'wins', value: wins },
      { name: 'ties', value: 2 },
      { name: 'losses', value: 1 },
      { name: 'pointDifferential', value: 8 },
      { name: 'points', value: points },
    ],
  });
  return {
    children: [
      { name: 'Grup A', standings: { entries: [entry(1, 'Brighton & Hove Albion', 7, 23)] } },
      { name: 'Grup B', standings: { entries: [entry(1, 'Tim B', 6, 20)] } },
    ],
  };
}

function scoreboardResponse() {
  return {
    events: [
      {
        id: 'match-1',
        date: '2025-01-01T12:00Z',
        competitions: [{
          status: {
            displayClock: '67′',
            type: { state: 'in', detail: '67th minute' },
          },
          competitors: [
            {
              homeAway: 'home',
              score: '2',
              team: {
                displayName: 'Brighton & Hove Albion',
                shortDisplayName: 'Brighton & Hove',
                abbreviation: 'BHA',
              },
            },
            {
              homeAway: 'away',
              score: '1',
              team: {
                displayName: 'Nottingham Forest',
                shortDisplayName: 'Nottingham Forest',
                abbreviation: 'NFO',
              },
            },
          ],
        }],
      },
      {
        id: 'match-2',
        date: '2025-01-02T12:00Z',
        competitions: [{
          status: { type: { state: 'pre', description: 'Scheduled' } },
          competitors: [
            { homeAway: 'home', team: { displayName: 'Tim Berikutnya' } },
            { homeAway: 'away', team: { displayName: 'Tim Tamu' } },
          ],
        }],
      },
      {
        id: 'match-3',
        date: '2024-12-31T12:00Z',
        competitions: [{
          status: { type: { state: 'post', detail: 'Full Time' } },
          competitors: [
            { homeAway: 'home', score: '3', team: { displayName: 'Tim Selesai' } },
            { homeAway: 'away', score: '0', team: { displayName: 'Tim Kalah' } },
          ],
        }],
      },
    ],
  };
}

test('league resolver recognizes documented codes and aliases', () => {
  assert.equal(resolveFootballLeague('premier league')?.slug, 'eng.1');
  assert.equal(resolveFootballLeague('INGGRIS')?.name, 'Premier League');
  assert.equal(resolveFootballLeague('LaLiga')?.slug, 'esp.1');
  assert.equal(resolveFootballLeague('serie a')?.slug, 'ita.1');
  assert.equal(resolveFootballLeague('Jerman')?.slug, 'ger.1');
  assert.equal(resolveFootballLeague('ligue1')?.slug, 'fra.1');
  assert.equal(resolveFootballLeague('champions')?.slug, 'uefa.champions');
  assert.equal(resolveFootballLeague('europa')?.slug, 'uefa.europa');
  assert.equal(resolveFootballLeague('BRI')?.slug, 'idn.1');
  assert.equal(resolveFootballLeague('worldcup')?.slug, 'fifa.world');
});

test('standings parse all groups and cache for one hour', async () => {
  let now = 1_000;
  let requests = 0;
  const service = new FootballService({
    now: () => now,
    fetcher: async () => {
      requests++;
      return Response.json(standingsResponse());
    },
  });

  const first = await service.getStandings('ucl');
  assert.deepEqual(first.groups, ['Grup A', 'Grup B']);
  assert.equal(first.entries[0]?.shortName, 'Brighton & Hove');
  assert.equal(first.entries[0]?.abbreviation, 'BHA');
  assert.deepEqual(first.entries.map(({ team, rank, gamesPlayed, wins, ties, losses, pointDifferential, points }) =>
    ({ team, rank, gamesPlayed, wins, ties, losses, pointDifferential, points })
  ), [
    { team: 'Brighton & Hove Albion', rank: 1, gamesPlayed: 10, wins: 7, ties: 2, losses: 1, pointDifferential: 8, points: 23 },
    { team: 'Tim B', rank: 1, gamesPlayed: 10, wins: 6, ties: 2, losses: 1, pointDifferential: 8, points: 20 },
  ]);
  now += 60 * 60 * 1000 - 1;
  await service.getStandings('ucl');
  assert.equal(requests, 1);
  now++;
  await service.getStandings('ucl');
  assert.equal(requests, 2);
});

test('scoreboard parses match state, scores, WIB time and uses a separate five-minute cache', async () => {
  let now = 5_000;
  let requestedUrl = '';
  let requests = 0;
  const service = new FootballService({
    now: () => now,
    fetcher: async (input) => {
      requests++;
      requestedUrl = String(input);
      return Response.json(scoreboardResponse());
    },
  });

  const result = await service.getScoreboard('epl', '20250101');
  const liveMatch = result.matches.find(({ state }) => state === 'in');
  assert.equal(new URL(requestedUrl).searchParams.get('dates'), '20250101');
  assert.deepEqual(liveMatch, {
    id: 'match-1',
    homeTeam: 'Brighton & Hove Albion',
    awayTeam: 'Nottingham Forest',
    homeShortName: 'Brighton & Hove',
    homeAbbreviation: 'BHA',
    awayShortName: 'Nottingham Forest',
    awayAbbreviation: 'NFO',
    homeScore: '2',
    awayScore: '1',
    state: 'in',
    statusDetail: '67th minute',
    displayClock: '67′',
    kickoffWib: 'Rab, 01 Jan 2025 19:00 WIB',
    kickoffTimestamp: Date.parse('2025-01-01T12:00Z'),
  });
  assert.deepEqual(result.matches.map(({ state }) => state), ['post', 'in', 'scheduled']);
  assert.equal(result.matches[0]?.statusDetail, 'Full Time');
  assert.equal(result.matches[2]?.homeTeam, 'Tim Berikutnya');
  now += 5 * 60 * 1000 - 1;
  await service.getScoreboard('epl', '20250101');
  assert.equal(requests, 1);
  now++;
  await service.getScoreboard('epl', '20250101');
  assert.equal(requests, 2);
});

test('invalid leagues and date formats return clear Indonesian errors', async () => {
  const service = new FootballService({ fetcher: async () => Response.json({ events: [] }) });
  await assert.rejects(
    service.getStandings('liga antah berantah'),
    (error: unknown) =>
      error instanceof FootballServiceError &&
      error.code === 'league-not-found' &&
      /Liga .* tidak dikenali/.test(error.message)
  );
  await assert.rejects(
    service.getScoreboard('epl', '2025-01-01'),
    (error: unknown) =>
      error instanceof FootballServiceError &&
      error.code === 'bad-request' &&
      /YYYYMMDD/.test(error.message)
  );
});

test('HTTP and network errors are translated to Indonesian messages', async () => {
  const httpService = new FootballService({
    fetcher: async () => new Response('', { status: 503 }),
  });
  await assert.rejects(
    httpService.getScoreboard('epl'),
    (error: unknown) =>
      error instanceof FootballServiceError &&
      error.code === 'server-error' &&
      /Layanan ESPN sedang bermasalah/.test(error.message)
  );

  const networkService = new FootballService({
    fetcher: async () => {
      throw new TypeError('fetch failed');
    },
  });
  await assert.rejects(
    networkService.getStandings('epl'),
    (error: unknown) =>
      error instanceof FootballServiceError &&
      error.code === 'network-error' &&
      /Tidak dapat terhubung/.test(error.message)
  );

  const timeoutService = new FootballService({
    fetcher: async () => {
      const error = new Error('timed out');
      error.name = 'TimeoutError';
      throw error;
    },
  });
  await assert.rejects(
    timeoutService.getStandings('epl'),
    (error: unknown) =>
      error instanceof FootballServiceError &&
      error.code === 'network-error' &&
      /timeout/.test(error.message)
  );
});
