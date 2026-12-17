import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { AUDIO_URLS, IMAGE_URLS, VOICE_FILES } from "../src/features/training-evaluation/assetLoader";

const dir = "public/game-audio";
describe("Training Evaluation pre-download list", () => {
  test("every voice file on disk is listed and every listed voice exists", () => {
    const onDisk = readdirSync(dir).filter((f) => /^(player|sayes|seif|tarek)-.*\.mp3$/.test(f)).sort();
    expect([...VOICE_FILES].sort()).toEqual(onDisk);
  });
  test("every voice referenced by the content is pre-downloaded and no WAV remains", () => {
    const src = readFileSync("src/features/training-evaluation/content.ts", "utf8") + readFileSync("src/features/training-evaluation/Game.tsx", "utf8");
    const used = new Set(src.match(/[a-z0-9-]+\.mp3/g) ?? []);
    for (const f of used) expect(VOICE_FILES as readonly string[]).toContain(f);
    expect(src).not.toMatch(/\.wav/);
    expect(readdirSync(dir).filter((f) => f.endsWith(".wav"))).toEqual([]);
  });
  test("local audio and image URLs resolve to real files", () => {
    for (const u of [...AUDIO_URLS, ...IMAGE_URLS]) if (!u.startsWith("/__l5e/")) expect(existsSync(`public${u}`)).toBe(true);
  });
});
