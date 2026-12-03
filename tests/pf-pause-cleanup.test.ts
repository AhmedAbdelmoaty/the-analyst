import { afterAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");

const g = globalThis as unknown as {
  window?: Record<string, unknown>;
  document?: Record<string, unknown>;
  HTMLMediaElement?: { prototype: { play: () => Promise<void> } };
};

const origWindow = g.window;
const origDocument = g.document;
const origHtmlMedia = g.HTMLMediaElement;

const mockPlay = function (this: HTMLMediaElement) {
  return Promise.resolve();
};
class MockAudioContext {
  state: AudioContextState = "running";
  async suspend() {
    this.state = "suspended";
  }
  async resume() {
    this.state = "running";
  }
  async close() {
    this.state = "closed";
  }
}

const nativeSetTimeout = globalThis.setTimeout;
const nativeClearTimeout = globalThis.clearTimeout;
const nativeSetInterval = globalThis.setInterval;
const nativeClearInterval = globalThis.clearInterval;

const mockWindow: Record<string, unknown> = {
  setTimeout: nativeSetTimeout,
  clearTimeout: nativeClearTimeout,
  setInterval: nativeSetInterval,
  clearInterval: nativeClearInterval,
  AudioContext: MockAudioContext,
};

const classList = new Set<string>();
const mockDocument = {
  documentElement: {
    classList: {
      add: (c: string) => classList.add(c),
      remove: (c: string) => classList.delete(c),
      contains: (c: string) => classList.has(c),
    },
  },
  querySelectorAll: () => [],
};

g.window = mockWindow;
g.document = mockDocument;
g.HTMLMediaElement = { prototype: { play: mockPlay } };

const pfPause = await import("../src/lib/pf-pause");

afterAll(() => {
  pfPause.uninstallPFPause();
  if (origWindow === undefined) delete g.window;
  else g.window = origWindow;
  if (origDocument === undefined) delete g.document;
  else g.document = origDocument;
  if (origHtmlMedia === undefined) delete g.HTMLMediaElement;
  else g.HTMLMediaElement = origHtmlMedia;
});

describe("pf-pause lifecycle cleanup and leak prevention", () => {
  test("repeated install/pause/play/uninstall cycles release timers, media, audio contexts, listeners, and restore globals", async () => {
    for (let cycle = 0; cycle < 5; cycle++) {
      pfPause.installPFPause();

      let unmountedCallbackFired = 0;
      const pauseEvents: boolean[] = [];
      const unsub = pfPause.subscribePause(() => pauseEvents.push(pfPause.isGamePaused()));

      // Globals are patched while active
      expect(mockWindow.setTimeout).not.toBe(nativeSetTimeout);
      expect(g.HTMLMediaElement?.prototype.play).not.toBe(mockPlay);
      expect(mockWindow.AudioContext).not.toBe(MockAudioContext);

      // Schedule virtual timers while paused
      pfPause.pauseGame();
      expect(classList.has("pf-paused")).toBe(true);
      const setTimeoutFn = mockWindow.setTimeout as typeof setTimeout;
      const setIntervalFn = mockWindow.setInterval as typeof setInterval;
      setTimeoutFn(() => {
        unmountedCallbackFired++;
      }, 20);
      setIntervalFn(() => {
        unmountedCallbackFired++;
      }, 20);

      // Trigger media playback & AudioContext creation while installed
      const endedListeners = new Set<() => void>();
      let pausedCount = 0;
      const fakeMedia = {
        paused: false,
        ended: false,
        src: "/sounds/test.mp3",
        isConnected: true,
        pause() {
          this.paused = true;
          pausedCount++;
        },
        addEventListener(event: string, fn: () => void) {
          if (event === "ended") endedListeners.add(fn);
        },
      } as unknown as HTMLMediaElement;
      await (g.HTMLMediaElement?.prototype.play as (this: HTMLMediaElement) => Promise<void>).call(fakeMedia);

      const Ctor = mockWindow.AudioContext as unknown as new () => MockAudioContext;
      const ctx = new Ctor();

      const midCounts = pfPause.getPFPauseDebugCounts();
      expect(midCounts.installed).toBe(true);
      expect(midCounts.timers).toBe(2);
      expect(midCounts.media).toBe(1);
      expect(midCounts.contexts).toBe(1);
      expect(midCounts.listeners).toBe(1);

      // Simulate game unmount / exit
      unsub();
      pfPause.discardPausedWork(true);
      pfPause.uninstallPFPause();

      // Originals restored & state completely cleared
      expect(mockWindow.setTimeout).toBe(nativeSetTimeout);
      expect(mockWindow.clearTimeout).toBe(nativeClearTimeout);
      expect(mockWindow.setInterval).toBe(nativeSetInterval);
      expect(mockWindow.clearInterval).toBe(nativeClearInterval);
      expect(g.HTMLMediaElement?.prototype.play).toBe(mockPlay);
      expect(mockWindow.AudioContext).toBe(MockAudioContext);
      expect(classList.has("pf-paused")).toBe(false);
      expect(pausedCount).toBe(1);
      expect(ctx.state).toBe("closed");

      const endCounts = pfPause.getPFPauseDebugCounts();
      expect(endCounts).toEqual({
        installed: false,
        paused: false,
        timers: 0,
        media: 0,
        resumeMedia: 0,
        contexts: 0,
        resumeCtx: 0,
        listeners: 0,
      });

      await new Promise((r) => nativeSetTimeout(r, 40));
      expect(unmountedCallbackFired).toBe(0);
    }
  });

  test("ended media removes itself from tracked sets while installed and Index/useSoundEffects wire cleanup", () => {
    pfPause.installPFPause();
    let endedCb: (() => void) | null = null;
    const fakeMedia = {
      paused: false,
      ended: false,
      src: "/sounds/one-shot.mp3",
      isConnected: true,
      pause() {},
      addEventListener(event: string, fn: () => void) {
        if (event === "ended") endedCb = fn;
      },
    } as unknown as HTMLMediaElement;
    void (g.HTMLMediaElement?.prototype.play as (this: HTMLMediaElement) => Promise<void>).call(fakeMedia);
    expect(pfPause.getPFPauseDebugCounts().media).toBe(1);
    if (endedCb) (endedCb as () => void)();
    expect(pfPause.getPFPauseDebugCounts().media).toBe(0);
    pfPause.uninstallPFPause();

    const indexSrc = readFileSync(join(ROOT, "src/pages/Index.tsx"), "utf8");
    expect(indexSrc).toContain("installPFPause()");
    expect(indexSrc).toContain("uninstallPFPause()");
    expect(indexSrc).toContain("discardPausedWork(true)");
    expect(indexSrc).toContain("stopAllSceneAudio()");

    const soundSrc = readFileSync(join(ROOT, "src/hooks/useSoundEffects.tsx"), "utf8");
    expect(soundSrc).toContain("loops.forEach((id) => clearInterval(id))");
    expect(soundSrc).toContain("ctx.close()");
  });
});
