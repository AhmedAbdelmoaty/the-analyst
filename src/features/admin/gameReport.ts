/**
 * How each catalog game's plays read in the admin dashboard. A game added to the catalog
 * appears automatically; an entry here only adds its score unit and ending names.
 */
import { GAME_CATALOG, type GameId } from "@/features/discovery/catalog";

export type Play = {
  id: string; game: string; started_at: string; last_event_at: string;
  step: number | null; steps: number | null; step_label: string | null;
  finished_at: string | null; result: "success" | "fail" | null;
  score: number | null; score_max: number | null; ending: string | null;
};
type ScoreUnit = "stars" | "points" | "correct";
type GameReport = { unit?: ScoreUnit; endings?: Record<string, string> };

const TIMEOUT = { timeout: "انتهى الوقت" };
const REPORTS: Partial<Record<GameId, GameReport>> = {
  "problem-framing": { endings: { strong: "صياغة قوية", weak: "صياغة غير كافية", ...TIMEOUT } },
  "problem-decomposition": { unit: "stars" },
  "training-evaluation": { unit: "points", endings: { win: "حكم صحيح", lossGuess: "حكم بالتخمين", lossData: "حكم دون أدلة كافية", ...TIMEOUT } },
  "reward-decision": { endings: { supported: "توصية مدعومة", insufficient: "توصية غير مدعومة" } },
  "behind-the-dots": { unit: "correct", endings: { perfect: "فوز كامل", saved: "فوز", wrongPlan: "خطة غير صحيحة", glitch: "لم تنجح المهمة" } },
  "crack-the-code": { unit: "points" },
  "investigation-file": { endings: { success: "اعتراض في محله", causation: "خلط الارتباط بالسببية", aggregate: "الاعتماد على الإجمالي", "unsupported-decision": "قرار دون دليل" } },
  "profit-paradox": { endings: { accepted: "توصية صحيحة" } },
};

export const ADMIN_GAMES = GAME_CATALOG.map((g) => ({ id: g.id as string, title: g.title as string, locked: Boolean(g.locked) }));
export const gameTitle = (id: string) => ADMIN_GAMES.find((g) => g.id === id)?.title ?? id;
const reportOf = (game: string): GameReport => REPORTS[game as GameId] ?? {};
export function endingLabel(game: string, ending: string | null) {
  if (!ending) return null;
  return reportOf(game).endings?.[ending] ?? (ending.startsWith("choice-") ? "توصية غير صحيحة" : null);
}

export type PlayStatus = "playing" | "success" | "fail";
export const playStatus = (p: Play): PlayStatus => (!p.finished_at ? "playing" : p.result === "success" ? "success" : "fail");
export const STATUS_LABEL: Record<PlayStatus | "new", string> = {
  new: "لم يبدأ", playing: "قيد اللعب", success: "مكتملة · ناجحة", fail: "مكتملة · غير ناجحة",
};

/** "7 من 9 نجوم", "المرحلة 2 من 4", "انتهى الوقت"… */
export function playProgress(p: Play) {
  if (p.finished_at) {
    if (p.ending === "timeout") return "انتهى الوقت";
    const unit = reportOf(p.game).unit;
    if (unit && p.score != null && p.score_max) {
      const word = unit === "stars" ? "نجوم" : unit === "points" ? "نقطة" : "إجابات صحيحة";
      const score = `${p.score} من ${p.score_max} ${word}`;
      const label = unit === "points" ? endingLabel(p.game, p.ending) : null;
      return label ? `${label} · ${score}` : score;
    }
    return endingLabel(p.game, p.ending) ?? "اكتملت";
  }
  if (p.step && p.steps) return `المرحلة ${p.step} من ${p.steps}`;
  return "البداية";
}

/** One line for a profile's recent-events list. */
export function playEvent(p: Play) {
  const title = `«${gameTitle(p.game)}»`;
  if (!p.finished_at) return `بدأ ${title}${p.step && p.steps ? ` — ${playProgress(p)}` : ""}`;
  const detail = playProgress(p);
  if (p.result === "success") return `أكمل ${title} بنجاح${detail !== "اكتملت" ? ` — ${detail}` : ""}`;
  return `أكمل ${title} — غير ناجحة${detail !== "اكتملت" ? ` (${detail})` : ""}`;
}
