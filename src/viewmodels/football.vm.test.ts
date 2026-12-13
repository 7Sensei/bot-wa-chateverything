import assert from 'node:assert/strict';
import test from 'node:test';
import { FootballService } from '../models/football.service.js';
import { FootballViewModel } from './football.vm.js';

function createViewModel(): FootballViewModel {
  const fetcher: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes('/standings')) {
      return Response.json({
        children: [{
          name: 'League',
          standings: {
            entries: [{
              team: { displayName: 'Arsenal FC' },
              stats: [
                { name: 'rank', value: 1 },
                { name: 'gamesPlayed', value: 20 },
                { name: 'wins', value: 15 },
                { name: 'ties', value: 3 },
                { name: 'losses', value: 2 },
                { name: 'pointDifferential', value: 25 },
                { name: 'points', value: 48 },
              ],
            }],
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
            { homeAway: 'home', team: { displayName: 'Arsenal FC' } },
            { homeAway: 'away', team: { displayName: 'Chelsea FC' } },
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
  assert.match(standings, /48/);
  assert.match(standings, /Sumber: ESPN Soccer/);

  const schedule = await viewModel.handleCommand('skorbola');
  assert.match(schedule, /Jadwal & Skor Premier League/);
  assert.match(schedule, /Arsenal FC vs Chelsea FC/);
  assert.match(schedule, /19:00 WIB/);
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
});

test('service errors are returned as readable command output', async () => {
  const output = await createViewModel().handleCommand('klasemen', ['liga-tidak-ada']);
  assert.match(output, /Liga .* tidak dikenali/);
  assert.match(output, /Sumber: ESPN Soccer/);
});
