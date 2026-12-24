import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { VIDEO_CATALOG, videoFile } from "../src/features/videos/catalog.ts";
import { mixVideos } from "../src/features/videos/mix.ts";
import { getVideoProgress, resumeAt, saveVideoProgress } from "../src/features/videos/progress.ts";

const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
  window: { dispatchEvent: () => true },
});

test("the ice-cream lesson is free and open; the others are locked annual videos like the paid games", () => {
  assert.deepEqual(VIDEO_CATALOG.map(v => [v.id, v.tier, v.locked]), [["correlation-vs-causation", "free", false], ["flaw-of-averages", "annual", true], ["survivorship-bias", "annual", true]]);
});

test("free videos ship every cut and quality with the site; annual ones never do", () => {
  for (const video of VIDEO_CATALOG) {
    for (const o of ["landscape", "portrait"] as const) for (const q of ["1080", "720"] as const) {
      const path = resolve("public/videos", video.folder, videoFile(o, q));
      assert.equal(existsSync(path), video.tier === "free", `${video.id} ${o}-${q}`);
    }
    for (const poster of Object.values(video.posters)) assert.ok(existsSync(resolve("public" + poster)), poster);
  }
});

test("watch progress resumes a partial view and marks a finished one", () => {
  saveVideoProgress("u1", "v", 30, 70);
  assert.equal(resumeAt(getVideoProgress("u1", "v")), 30);
  assert.equal(getVideoProgress("u1", "v")?.watched, false);
  saveVideoProgress("u1", "v", 69, 70);
  assert.deepEqual(getVideoProgress("u1", "v"), { position: 0, duration: 70, watched: true });
  assert.equal(getVideoProgress("u2", "v"), null, "progress stays with its account");
});

test("video files are never precached by the service worker", () => {
  const config = readFileSync(resolve("vite.config.ts"), "utf8");
  assert.doesNotMatch(config, /mp4/);
});

test("the All tab puts one video after every three games and never drops a card", () => {
  assert.deepEqual(mixVideos([1, 2, 3, 4, 5, 6, 7, 8, 9], ["a", "b", "c"]), [1, 2, 3, "a", 4, 5, 6, "b", 7, 8, 9, "c"]);
  assert.deepEqual(mixVideos([1, 2], ["a", "b"]), [1, 2, "a", "b"]);
  assert.deepEqual(mixVideos([1, 2, 3, 4], []), [1, 2, 3, 4]);
});
