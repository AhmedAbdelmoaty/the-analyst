import { expect, test } from 'bun:test';
import { videoAccess } from '../src/features/videos/access';
import { cardAccess } from '../src/features/platform-shell/accessPresentation';
import { GAME_CATALOG } from '../src/features/discovery/catalog';

const snap = (enforcement: boolean | null, entitled: boolean | null) => ({ enforcement, entitled, expiresAt: null });
const free = { tier: 'free', locked: false } as const, soon = { tier: 'annual', locked: true } as const, live = { tier: 'annual', locked: false } as const;

test('before payments: annual videos are Coming Soon for players and open for admins', () => {
  for (const s of [null, snap(false, false), snap(true, true), snap(null, null)]) expect(videoAccess(soon, false, s).state).toBe('soon');
  expect(videoAccess(soon, true, null)).toEqual({ state: 'allow', label: 'سنوية · متاحة حاليًا', action: null });
});
test('payments on: subscribers watch, the free plan is locked, a failed check never claims unpaid', () => {
  expect(videoAccess(live, false, snap(true, true)).state).toBe('allow');
  expect(videoAccess(live, false, snap(true, false))).toEqual({ state: 'deny', label: 'تحتاج الاشتراك السنوي', action: 'افتح الوصول' });
  expect(videoAccess(live, false, snap(true, null)).state).toBe('verify');
  expect(videoAccess(live, false, snap(null, null)).state).toBe('verify');
});
test('free videos are always open and carry no badge', () => {
  for (const s of [null, snap(true, false), snap(null, null)]) expect(videoAccess(free, false, s)).toEqual({ state: 'allow', label: null, action: null });
});
test('an annual video and an annual game always get the same decision', () => {
  const game = GAME_CATALOG.find(g => g.tier === 'annual')!;
  for (const e of [true, false, null]) for (const n of [true, false, null]) expect(videoAccess(live, false, snap(e, n)).state).toBe(cardAccess(game, { status: 'new' }, snap(e, n)).decision);
});
