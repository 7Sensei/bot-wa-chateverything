import assert from 'node:assert/strict';
import test from 'node:test';
import { FootballService } from '../models/football.service.js';
import { FootballViewModel, formatTeamLabel } from './football.vm.js';

function createViewModel(): FootballViewModel {
  const standing = (rank: number, displayName: string, shortDisplayName?: string, abbreviation?: string) => ({
    team: {
      displayName,
      ...(shortDisplayName ? { shortDisplayName } : {}),
      ...(abbreviation ? { abbreviation } : {}),
    },
    stats: [
      { name: 'rank', value: rank },
      { name: 'gamesPlayed', value: 20 },
      { name: 'wins', value: 15 },
      { name: 'ties', value: 3 },
      { name: 'losses', value: 2 },
      { name: 'pointDifferential', value: 25 },
      { name: 'points', value: 48 - rank },
    ],
  });
  const fetcher: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes('/standings')) {
      return Response.json({
        children: [{
          name: 'League',
          standings: {
            entries: [
              standing(1, 'Arsenal FC'),
              standing(2, 'Brighton & Hove Albion', 'Brighton & Hove', 'BHA'),
              standing(3, 'Nottingham Forest', 'Nottingham Forest', 'NFO'),
            ],
          },
        }],
      });
    }
    return Response.json({
      events: [{
        id: 'upcoming',
        date: '2025-01-01T12:00Z',
        competitions: [{
          status: { type: { state: 'pre', description: 'Scheduled' } },
          competitors: [
            {
              homeAway: 'home',
              team: {
                displayName: 'Brighton & Hove Albion',
                shortDisplayName: 'Brighton & Hove',
                abbreviation: 'BHA',
              },
            },
            {
              homeAway: 'away',
              team: {
                displayName: 'Nottingham Forest',
                shortDisplayName: 'Nottingham Forest',
                abbreviation: 'NFO',
              },
            },
          ],
        }],
      }],
    });
  };
  return new FootballViewModel(new FootballService({ fetcher }));
}

test('football guide lists supported league codes and source', async () => {
  const result = await createViewModel().handleCommand('bola');
  assert.match(result, /\.klasemen \[liga\]/);
  assert.match(result, /epl, laliga, seriea, bundesliga, ligue1, ucl, uel, liga1/);
  assert.match(result, /Sumber: ESPN Soccer/);
});

test('standings and schedule commands format ESPN information and default to EPL', async () => {
  const viewModel = createViewModel();
  const standings = await viewModel.handleCommand('klasemen');
  assert.match(standings, /Klasemen Premier League/);
  assert.match(standings, /Arsenal FC/);
  assert.match(standings, /15\/3\/2/);
  assert.match(standings, /BHA/);
  assert.match(standings, /NFO/);
  const table = standings.match(/```([\s\S]*?)```/)?.[1];
  assert.ok(table);
  assert.ok(table.split('\n').filter(Boolean).every((line) => line.length === 33));
  assert.doesNotMatch(standings, /\.\.\.|…/);
  assert.match(standings, /Sumber: ESPN Soccer/);

  const schedule = await viewModel.handleCommand('skorbola');
  assert.match(schedule, /Jadwal & Skor Premier League/);
  assert.match(schedule, /BHA vs NFO/);
  assert.match(schedule, /19:00 WIB/);
  assert.doesNotMatch(schedule, /\.\.\.|…/);
});

test('bola subcommands and league summary route to standings and scoreboard', async () => {
  const viewModel = createViewModel();
  const standings = await viewModel.handleCommand('bola', ['klasemen', 'liga1']);
  assert.match(standings, /Klasemen Liga 1 Indonesia/);
  const schedule = await viewModel.handleCommand('bola', ['jadwal', 'epl']);
  assert.match(schedule, /Jadwal & Skor Premier League/);
  const summary = await viewModel.handleCommand('bola', ['epl']);
  assert.match(summary, /Premier League — Ringkasan/);
  assert.match(summary, /5 Besar Klasemen/);
  const table = summary.match(/```([\s\S]*?)```/)?.[1];
  assert.ok(table);
  assert.ok(table.split('\n').filter(Boolean).every((line) => line.length === 33));
});

test('long club names use ESPN short names, ESPN abbreviations, or generated initials', () => {
  assert.equal(formatTeamLabel('Brighton & Hove Albion'), 'BHA');
  assert.equal(formatTeamLabel('Nottingham Forest'), 'NF');
  assert.equal(formatTeamLabel('Borussia Mönchengladbach'), 'BM');
  assert.equal(formatTeamLabel('Manchester City', 'Man City', 'MCI'), 'Man City');
  assert.equal(formatTeamLabel('Brighton & Hove Albion', 'Brighton & Hove', 'BHA'), 'BHA');
  assert.equal(formatTeamLabel('Arsenal'), 'Arsenal');
});

test('service errors are returned as readable command output', async () => {
  const output = await createViewModel().handleCommand('klasemen', ['liga-tidak-ada']);
  assert.match(output, /Liga .* tidak dikenali/);
  assert.match(output, /Sumber: ESPN Soccer/);
});
