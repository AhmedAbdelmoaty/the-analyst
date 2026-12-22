import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { enqueuePlay, MAX_PLAY_QUEUE, toPlayEvent, type PlayEvent } from "../src/lib/analytics/playsCore";
import { ADMIN_GAMES, playEvent, playProgress, playStatus, STATUS_LABEL, type Play } from "../src/features/admin/gameReport";
import { delta, maskPhone, formatPhone, countryName } from "../src/features/admin/format";
import { GAME_CATALOG } from "../src/features/discovery/catalog";

const play = (p: Partial<Play>): Play => ({ id: "p", game: "problem-decomposition", started_at: "2026-12-20T10:00:00Z", last_event_at: "2026-12-20T10:05:00Z", step: null, steps: null, step_label: null, finished_at: null, result: null, score: null, score_max: null, ending: null, ...p });

describe("play events", () => {
  test("finish needs a result; out-of-range numbers and long labels are dropped or trimmed", () => {
    expect(toPlayEvent("id", "g", "finish", {})).toBeNull();
    expect(toPlayEvent("id", "g", "pause")).toBeNull();
    const ev = toPlayEvent("id", "g", "progress", { step: 99, steps: 4, label: "x".repeat(80) })!;
    expect(ev.step).toBeUndefined();
    expect(ev.steps).toBe(4);
    expect(ev.step_label).toHaveLength(60);
    expect(toPlayEvent("id", "g", "finish", { result: "success", score: 7.4, scoreMax: 9 })).toMatchObject({ result: "success", score: 7, score_max: 9 });
  });
  test("a full queue drops progress first and always keeps start and finish", () => {
    let q: PlayEvent[] = [{ play_id: "a", game: "g", event: "start" }];
    for (let i = 0; i < MAX_PLAY_QUEUE; i++) q = enqueuePlay(q, { play_id: "a", game: "g", event: "progress", step: 1 });
    q = enqueuePlay(q, { play_id: "a", game: "g", event: "finish", result: "fail" });
    expect(q).toHaveLength(MAX_PLAY_QUEUE);
    expect(q[0].event).toBe("start");
    expect(q.at(-1)!.event).toBe("finish");
  });
  test("every catalog game reports plays, and iframe games use the platform channel", () => {
    expect(ADMIN_GAMES.map((g) => g.id)).toEqual(GAME_CATALOG.map((g) => g.id));
    for (const file of ["public/crack-the-code/game.js", "public/decision-matrix/app.js", "public/investigation-file/js/investigation.mjs", "public/problem-decomposition/index.html"]) {
      const source = readFileSync(file, "utf8");
      expect(source).toMatch(/type: ?'play'/);
      expect(source).toMatch(/event: ?'start'/);
      expect(source).toMatch(/event: ?'finish'/);
    }
    for (const file of ["src/pages/Index.tsx", "src/features/training-evaluation/Game.tsx", "src/features/reward-decision/RewardDecisionGame.tsx", "src/features/behind-the-dots/BehindTheDotsGame.tsx", "src/features/profit-paradox/ProfitParadoxGame.tsx"]) {
      expect(readFileSync(file, "utf8")).toContain("usePlayTracker(");
    }
  });
});

describe("admin game report", () => {
  test("statuses use the approved wording", () => {
    expect(STATUS_LABEL).toEqual({ new: "لم يبدأ", playing: "قيد اللعب", success: "مكتملة · ناجحة", fail: "مكتملة · غير ناجحة" });
    expect(playStatus(play({}))).toBe("playing");
    expect(playStatus(play({ finished_at: "x", result: "fail" }))).toBe("fail");
  });
  test("progress reads as stage, stars or the ending", () => {
    expect(playProgress(play({ step: 2, steps: 4 }))).toBe("المرحلة 2 من 4");
    expect(playProgress(play({ finished_at: "x", result: "success", score: 7, score_max: 9 }))).toBe("7 من 9 نجوم");
    expect(playProgress(play({ game: "training-evaluation", finished_at: "x", result: "fail", ending: "timeout" }))).toBe("انتهى الوقت");
    expect(playProgress(play({ game: "training-evaluation", finished_at: "x", result: "success", ending: "win" }))).toBe("حكم صحيح");
    expect(playProgress(play({ game: "training-evaluation", finished_at: "x", result: "success", ending: "win", score: 75, score_max: 100 }))).toBe("حكم صحيح · 75 من 100 نقطة");
    expect(playProgress(play({ game: "reward-decision", finished_at: "x", result: "success", ending: "supported" }))).toBe("توصية مدعومة");
    expect(playEvent(play({ finished_at: "x", result: "success", score: 7, score_max: 9 }))).toBe("أكمل «مين طفّى المدينة؟» بنجاح — 7 من 9 نجوم");
  });
});

describe("admin formatting", () => {
  test("list phones are masked, profile phones are grouped", () => {
    expect(maskPhone("+201001234821")).toBe("+20 100 *** 4821");
    expect(formatPhone("+201001234821")).toBe("+20 100 123 4821");
    expect(maskPhone(null)).toBe("—");
  });
  test("change against the previous period", () => {
    expect(delta(124, 100)).toEqual({ text: "▲ 24%", up: true });
    expect(delta(97, 100)).toEqual({ text: "▼ 3%", up: false });
    expect(delta(5, 0)).toBeNull();
  });
  test("countries come from the phone's calling code", () => {
    expect(countryName("EG")).toBe("مصر");
    expect(countryName("unknown")).toBe("غير محددة");
  });
});

describe("admin SQL (pending review)", () => {
  const sql = readFileSync("drizzle/migrations/0024_game_plays_and_admin_reports.sql", "utf8");
  test("every admin read checks the role on the server; play writes are owner-bound", () => {
    for (const fn of ["admin_users_page", "admin_user_profile", "admin_games_summary", "admin_overview_v2", "admin_export_users", "admin_export_again", "admin_export_status"]) {
      const body = sql.slice(sql.indexOf(`FUNCTION public.${fn}(`), sql.indexOf("$$;", sql.indexOf(`FUNCTION public.${fn}(`)));
      expect(body).toContain("PERFORM public.admin_require();");
    }
    expect(sql).toContain("WHERE id = _play_id AND user_id = _uid");
    expect(sql).toContain("REVOKE ALL ON public.game_plays FROM PUBLIC, anon, authenticated;");
  });
  test("helpers that read private data are not callable by clients", () => {
    for (const fn of ["admin_require()", "admin_people()", "admin_users_query(text, text, text, text, date, date)", "admin_period_kpis(date, date)", "admin_export_rows(uuid[])"]) {
      expect(sql).toContain(`REVOKE ALL ON FUNCTION public.${fn} FROM PUBLIC, anon, authenticated;`);
    }
  });
});
