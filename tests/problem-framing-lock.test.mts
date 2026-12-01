import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('problem framing is unlocked for all players', () => {
  const source = readFileSync(new URL('../src/features/discovery/catalog.ts', import.meta.url), 'utf8');
  const entry = source.split('\n').find(line => line.includes("id: 'problem-framing'"));
  assert.ok(entry);
  assert.match(entry, /locked: false/);
});

test('problem framing is the first game in the catalog', () => {
  const source = readFileSync(new URL('../src/features/discovery/catalog.ts', import.meta.url), 'utf8');
  const entries = [...source.matchAll(/id: '([^']+)'/g)];
  assert.equal(entries[0]?.[1], 'problem-framing');
});