import { describe, expect, test } from "bun:test";
import { initialState, reduce, type State } from "../src/features/training-evaluation/engine";
import { SCORE_MAX, scoreRun, winTier } from "../src/features/training-evaluation/score";
import { loadRun, newRun, storageKey } from "../src/features/training-evaluation/persistence";
import { spokenFraction } from "../src/features/training-evaluation/voiceCues";
import { VOICE_FILES } from "../src/features/training-evaluation/assetLoader";

const mail = (over: Partial<State> = {}): State => ({ ...initialState(), phase: "office", officeEntered: true, view: "email", path: "ask", asked: ["respondents"], claim: "notRep", evidence: "respondents", sayes: "later", ...over });
const send = (s: State) => reduce(s, { type: "send" });

describe("Training Evaluation score", () => {
  test("more help always scores lower, whatever the speed", () => {
    const solo = send(mail());
    const late = send(reduce(mail(), { type: "sayesFifty" }));
    const early = send(mail({ sayes: "fifty" }));
    const rescued = send(reduce(mail({ sayes: "fifty" }), { type: "sayesWarned" }));
    const order = [solo, late, early, rescued];
    expect(order.map(winTier)).toEqual(["solo", "late", "early", "rescued"]);
    for (let i = 1; i < order.length; i++) expect(scoreRun(order[i - 1], 0).total).toBeGreaterThan(scoreRun(order[i], 120).total);
    expect(scoreRun(solo, 60).total).toBe(SCORE_MAX);
    expect(order.map(s => scoreRun(s, 60).stars)).toEqual([3, 2, 1, 1]);
  });
  test("paying 10 without buying the hint still counts as unassisted", () => {
    expect(winTier(send(mail({ sayes: "ten" })))).toBe("solo");
  });
  test("losses score nothing and end the round: only a full restart plays again", () => {
    for (const lost of [send(mail({ claim: "aBetter" })), reduce(mail(), { type: "timeout" })]) {
      expect(scoreRun(lost, 100).total).toBe(0);
      expect(send(lost)).toBe(lost);
      expect(reduce(lost, { type: "restart" })).toEqual(initialState());
    }
  });
  test("the warning only marks players who paid at the start, and a restart clears everything", () => {
    expect(reduce(mail(), { type: "sayesWarned" }).warned).toBe(false);
    expect(reduce(mail({ warned: true, lateHint: true }), { type: "restart" })).toEqual(initialState());
  });
  test("a save from before scoring still opens", () => {
    const old = JSON.parse(JSON.stringify(newRun("a")));
    for (const key of ["lateHint", "warned"]) delete old.state[key];
    expect(loadRun("a", { getItem: k => k === storageKey("a") ? JSON.stringify(old) : null })?.state).toEqual(initialState());
  });
  test("every voice has speech cues that finish the line and never run backwards", () => {
    for (const file of VOICE_FILES) {
      let last = 0;
      for (let t = 0; t <= 32; t += .25) { const f = spokenFraction(file, t, 1e9); expect(f).toBeGreaterThanOrEqual(last); last = f; }
      expect(last).toBe(1);
    }
  });
});
