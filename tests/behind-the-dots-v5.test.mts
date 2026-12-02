import assert from "node:assert/strict";
import test from "node:test";
import { CASES } from "../src/features/behind-the-dots/data/cases.ts";
import { initialState, reducer, ROUND_SECONDS, totalScore } from "../src/features/behind-the-dots/engine/gameState.ts";
import { loadState, saveState, sessionKey } from "../src/features/behind-the-dots/engine/persistence.ts";

const run = (state: any, ...actions: any[]) => actions.reduce(reducer, state);
const startChallenge = () => run(
  initialState,
  { type: "start", seed: 123 },
  ...Array.from({ length: 8 }, () => ({ type: "advanceBriefing" })),
  { type: "openCase" },
  { type: "revealTutorialPoint" },
  { type: "showTutorialDays" },
  { type: "setGuess", value: "up" },
  { type: "submitTutorial" },
  { type: "startChallenges" },
);
const resolveAndAdvance = (state: any, kind: "answer" | "timeout", value = "up") => run(
  state,
  kind === "answer" ? { type: "answer", value } : { type: "timeout" },
  { type: "attach" },
);

test("the active challenge starts with three hearts and a 20 second clock", () => {
  assert.equal(ROUND_SECONDS, 20);
  assert.equal(startChallenge().hearts, 3);
});

test("one challenge answer resolves exactly once and wrong answers cost one heart", () => {
  const before = startChallenge();
  const right = run(before, { type: "answer", value: "up" }, { type: "answer", value: "down" });
  assert.equal(right.phase, "reveal");
  assert.equal(right.results.C1.points, 3);
  assert.equal(right.hearts, 3);

  const wrong = run(before, { type: "answer", value: "down" }, { type: "timeout" });
  assert.equal(wrong.results.C1.points, 0);
  assert.equal(wrong.hearts, 2);
  assert.equal(totalScore(wrong), 0);
});

test("surviving all four cases leads to recommendation and zero hearts ends as glitch", () => {
  let zeroHearts = startChallenge();
  for (let i = 0; i < 3; i++) zeroHearts = resolveAndAdvance(zeroHearts, "timeout");
  assert.equal(zeroHearts.phase, "ending");
  assert.equal(zeroHearts.ending, "glitch");
  assert.equal(zeroHearts.hearts, 0);
  assert.equal(zeroHearts.evidence.length, 3);

  let survived = startChallenge();
  for (let i = 0; i < CASES.length; i++) survived = resolveAndAdvance(survived, "answer", ["up", "up", "none", "down"][i]);
  assert.equal(survived.phase, "recommendation");
  assert.equal(survived.caseIndex, 3);
  assert.equal(survived.hearts, 3);
  assert.equal(survived.evidence.length, 4);
});

test("supported recommendation produces Perfect or Saved, wrong plan produces wrongPlan", () => {
  let perfect = startChallenge();
  for (let i = 0; i < CASES.length; i++) perfect = resolveAndAdvance(perfect, "answer", ["up", "up", "none", "down"][i]);
  perfect = run(perfect, { type: "recommendationAnswer", choice: "B" });
  assert.equal(perfect.phase, "ending");
  assert.equal(perfect.ending, "perfect");
  assert.equal(run(perfect, { type: "finishEnding" }).phase, "debrief");

  let saved = resolveAndAdvance(startChallenge(), "timeout");
  for (let i = 1; i < CASES.length; i++) saved = resolveAndAdvance(saved, "answer", ["up", "up", "none", "down"][i]);
  saved = run(saved, { type: "recommendationAnswer", choice: "B" });
  assert.equal(saved.ending, "saved");

  let wrongPlan = startChallenge();
  for (let i = 0; i < CASES.length; i++) wrongPlan = resolveAndAdvance(wrongPlan, "answer", ["up", "up", "none", "down"][i]);
  wrongPlan = run(wrongPlan, { type: "recommendationAnswer", choice: "A" });
  assert.equal(wrongPlan.phase, "ending");
  assert.equal(wrongPlan.recommendationAttempts.length, 1);
  assert.equal(wrongPlan.ending, "wrongPlan");
});

test("per-user save does not read or overwrite the legacy v3 progress key", () => {
  const store = new Map<string, string>([["the-analyst:behind-dots:v3:u1", JSON.stringify({ keep: true })]]);
  const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); }, removeItem: (key: string) => { store.delete(key); } };
  const fresh = loadState(storage, "u1");
  assert.equal(fresh.phase, "cover");
  saveState(storage, "u1", fresh);
  assert.equal(sessionKey("u1").includes("v6"), true);
  assert.equal(store.get("the-analyst:behind-dots:v3:u1"), JSON.stringify({ keep: true }));
});
