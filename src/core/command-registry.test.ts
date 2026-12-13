import assert from 'node:assert/strict';
import test from 'node:test';
import { CommandRegistry } from './command-registry.js';

test('CommandRegistry resolves aliases case-insensitively', async () => {
  const registry = new CommandRegistry<{ value: number }, number>();
  registry.register(['sum', 's'], (context) => context.value + 1);

  assert.equal(registry.has('SUM'), true);
  assert.equal(await registry.get('s')?.({ value: 4 }, 's'), 5);
  assert.deepEqual(registry.commands(), ['s', 'sum']);
});

test('CommandRegistry rejects duplicate commands', () => {
  const registry = new CommandRegistry<unknown, unknown>();
  registry.register(['one'], () => null);

  assert.throws(() => registry.register(['two', 'ONE'], () => null), /sudah terdaftar/);
  assert.equal(registry.has('two'), false, 'failed registration must not partially mutate the registry');
});
