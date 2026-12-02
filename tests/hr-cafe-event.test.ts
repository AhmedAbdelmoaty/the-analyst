import { describe, expect, test } from "bun:test";
import { GAME_CATALOG } from "../src/features/discovery/catalog";
import { isCorrect } from "../src/features/training-evaluation/engine";

describe("HR Café event", () => {
  test("Problem Framing is first and the only open game while Training Evaluation remains in catalog", () => {
    expect(GAME_CATALOG[0].id).toBe("problem-framing");
    expect(GAME_CATALOG.filter(g => !g.locked).map(g => g.id)).toEqual(["problem-framing"]);
    expect(GAME_CATALOG.some(g => g.id === "training-evaluation")).toBe(true);
  });
  test("only the unrepresentative-sample claim with the respondents evidence wins", () => {
    expect(isCorrect("notRep", "respondents")).toBe(true);
    expect(isCorrect("aBetter", "complaints")).toBe(false);
    expect(isCorrect("notRep", "attendance")).toBe(false);
  });
});
