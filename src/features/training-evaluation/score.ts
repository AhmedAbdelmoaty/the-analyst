import type { State } from "./engine";

/** How much help a correct answer needed, best first. Bands never overlap, so more help always scores lower. */
export type WinTier = "solo" | "late" | "early" | "rescued";
export const SCORE_MAX = 100;
export const SPEED_MAX = 10;
/** Sending with this much time left already earns the whole speed bonus. */
export const FAST_SECONDS = 60;
const BASE: Record<WinTier, number> = { solo: 90, late: 70, early: 50, rescued: 35 };
const STARS: Record<WinTier, 1 | 2 | 3> = { solo: 3, late: 2, early: 1, rescued: 1 };

export function winTier(s: State): WinTier {
  if (s.sayes !== "fifty") return "solo";
  if (s.lateHint) return "late";
  return s.warned ? "rescued" : "early";
}

export interface RunScore { won: boolean; tier: WinTier | null; stars: 0 | 1 | 2 | 3; help: number; speed: number; total: number }
export function scoreRun(s: State, secondsLeft: number): RunScore {
  if (s.outcome !== "win") return { won: false, tier: null, stars: 0, help: 0, speed: 0, total: 0 };
  const tier = winTier(s);
  const speed = Math.round(SPEED_MAX * Math.min(1, Math.max(0, secondsLeft) / FAST_SECONDS));
  return { won: true, tier, stars: STARS[tier], help: BASE[tier], speed, total: BASE[tier] + speed };
}
