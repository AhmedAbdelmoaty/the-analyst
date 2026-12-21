/** Pure helpers for play reporting (no network), shared by the tracker and tests. */
export type PlayEventType = "start" | "progress" | "finish";
export type PlayResult = "success" | "fail";
export interface PlayEvent {
  play_id: string;
  game: string;
  event: PlayEventType;
  step?: number;
  steps?: number;
  step_label?: string;
  result?: PlayResult;
  score?: number;
  score_max?: number;
  ending?: string;
}
/** What a game reports; the tracker adds the play id and game. */
export type PlayProgress = { step: number; steps: number; label?: string };
export type PlayFinish = { result: PlayResult; score?: number; scoreMax?: number; ending?: string; step?: number; steps?: number; label?: string };

export const MAX_PLAY_QUEUE = 200;
/** Keeps the queue bounded: progress events are dropped first, start/finish are always kept. */
export function enqueuePlay(queue: PlayEvent[], ev: PlayEvent): PlayEvent[] {
  const next = [...queue, ev];
  while (next.length > MAX_PLAY_QUEUE) {
    const i = next.findIndex((e) => e.event === "progress");
    next.splice(i < 0 ? 0 : i, 1);
  }
  return next;
}
const int = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n) : undefined);
const text = (s: unknown) => (typeof s === "string" && s.trim() ? s.trim().slice(0, 60) : undefined);
/** Normalises untrusted input (also used for iframe messages) into a play event, or null. */
export function toPlayEvent(playId: string, game: string, event: unknown, data: Partial<PlayProgress & PlayFinish> = {}): PlayEvent | null {
  if (event !== "start" && event !== "progress" && event !== "finish") return null;
  if (event === "finish" && data.result !== "success" && data.result !== "fail") return null;
  const ev: PlayEvent = { play_id: playId, game, event };
  const step = int(data.step), steps = int(data.steps);
  if (step !== undefined && step >= 0 && step <= 50) ev.step = step;
  if (steps !== undefined && steps >= 1 && steps <= 50) ev.steps = steps;
  const label = text(data.label); if (label) ev.step_label = label;
  if (event === "finish") {
    ev.result = data.result;
    const score = int(data.score), max = int(data.scoreMax);
    if (score !== undefined && score >= 0) ev.score = score;
    if (max !== undefined && max >= 1) ev.score_max = max;
    const ending = text(data.ending); if (ending) ev.ending = ending;
  }
  return ev;
}
