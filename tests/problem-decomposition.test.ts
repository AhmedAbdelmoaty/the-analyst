import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { GAME_CATALOG } from '../src/features/discovery/catalog';
import { isGameComingSoon } from '../src/features/discovery/availability';

describe('three-game release', () => {
  it('puts the three open games first and leaves every other game locked for players', () => {
    expect(GAME_CATALOG.slice(0, 3).map(game => game.id)).toEqual(['problem-framing', 'problem-decomposition', 'training-evaluation']);
    expect(GAME_CATALOG.filter(game => !isGameComingSoon(game, false)).map(game => game.id)).toEqual(['problem-framing', 'problem-decomposition', 'training-evaluation']);
    for (const game of GAME_CATALOG.slice(3)) expect(isGameComingSoon(game, false)).toBe(true);
  });
  it('keeps every game open to admins', () => {
    for (const game of GAME_CATALOG) expect(isGameComingSoon(game, true)).toBe(false);
  });
});

describe('dark city owner snapshot', () => {
  const source = readFileSync('public/problem-decomposition/persistence.js', 'utf8');
  function persistence(name: string) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const window: { name: string; DCPersistence?: any } = { name };
    runInNewContext(source, { window });
    return window.DCPersistence;
  }
  it('isolates progress by account', () => {
    expect(persistence('player-a').prefix).not.toBe(persistence('player-b').prefix);
  });
  it('keeps shared tree nodes identical after reload so fixing a leaf updates the actual tree', () => {
    const api = persistence('player-a');
    const leaf = { faulty: true, actual: 100 };
    const root = { children: [leaf] };
    const restored = api.unpack(JSON.parse(JSON.stringify(api.pack({ L: { root, reveal: leaf, paths: [[root, leaf]] }, S: { path: [root, leaf], whyLeaf: leaf } }))));
    restored.S.whyLeaf.faulty = false;
    expect(restored.L.root.children[0].faulty).toBe(false);
    expect(restored.S.path[1]).toBe(restored.L.reveal);
    expect(restored.L.paths[0][1]).toBe(restored.S.whyLeaf);
  });
});

describe('paused timer preserves active play time', () => {
  const html = readFileSync('public/problem-decomposition/index.html', 'utf8');
  const remMs = html.match(/function remMs\(\)\{[^}]+\}/)![0];
  it('does not spend the countdown while paused or after a reload', () => {
    const state = { deadline: 50000, pausedAt: 10000 };
    const remaining = runInNewContext(`${remMs}; remMs()`, { S: state, L: { time: 45 }, Date: { now: () => 90000 } });
    expect(remaining).toBe(40000);
  });
  it('counts down normally while the player is active', () => {
    const remaining = runInNewContext(`${remMs}; remMs()`, { S: { deadline: 50000, pausedAt: 0 }, L: { time: 45 }, Date: { now: () => 12000 } });
    expect(remaining).toBe(38000);
  });
});
