import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('training evaluation is open to signed-in players like the first free games', () => {
  const source = readFileSync(new URL('../src/features/discovery/catalog.ts', import.meta.url), 'utf8');
  const entry = source.split('\n').find(line => line.includes("id: 'training-evaluation'"));
  assert.ok(entry);
  assert.match(entry, /tier: 'free', locked: false/);
});