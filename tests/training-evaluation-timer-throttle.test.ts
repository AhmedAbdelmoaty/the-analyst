import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  TIMER_SAVE_THROTTLE_MS,
  advanceRun,
  createSnapshotSaver,
  loadRun,
  newRun,
  saveRun,
  storageKey,
} from "../src/features/training-evaluation/persistence";

function createFakeClock() {
  let now = 0;
  let nextId = 1;
  const tasks = new Map<number, { runAt: number; fn: () => void }>();

  return {
    now: () => now,
    setTimer: (fn: () => void, ms: number) => {
      const id = nextId++;
      tasks.set(id, { runAt: now + ms, fn });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimer: (id: ReturnType<typeof setTimeout>) => {
      tasks.delete(id as unknown as number);
    },
    advanceBy: (ms: number) => {
      const target = now + ms;
      while (true) {
        let earliestId: number | null = null;
        let earliestAt = Infinity;
        for (const [id, task] of tasks.entries()) {
          if (task.runAt <= target && task.runAt < earliestAt) {
            earliestAt = task.runAt;
            earliestId = id;
          }
        }
        if (earliestId === null) break;
        const task = tasks.get(earliestId)!;
        tasks.delete(earliestId);
        now = task.runAt;
        task.fn();
      }
      now = target;
    },
    pendingTimers: () => tasks.size,
  };
}

function createSpyStorage() {
  const store = new Map<string, string>();
  let setItemCalls = 0;
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      setItemCalls++;
      store.set(key, value);
    },
  };
  return {
    storage,
    get setItemCalls() {
      return setItemCalls;
    },
    resetCalls: () => {
      setItemCalls = 0;
    },
  };
}

describe("Training Evaluation timer persistence throttling", () => {
  test("frequent 100ms timer ticks do not call localStorage.setItem on every tick", () => {
    const clock = createFakeClock();
    const spy = createSpyStorage();
    const saver = createSnapshotSaver({
      delayMs: TIMER_SAVE_THROTTLE_MS,
      write: (run) => saveRun(run, spy.storage),
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
    });

    let current = newRun("player-throttle");
    current = advanceRun(current, { type: "start" });
    saver.saveImmediate(current);
    expect(spy.setItemCalls).toBe(1);
    spy.resetCalls();

    // Simulate 55 ticks at 100ms intervals (5.5s total gameplay)
    for (let i = 1; i <= 55; i++) {
      current = {
        ...current,
        ui: { ...current.ui, "global:voice": i * 0.1 },
        timers: { ...current.timers, analysis: i * 100 },
      };
      saver.scheduleSave(current);
      clock.advanceBy(100);
    }

    // Over 55 ticks at 100ms, writes are throttled to at most once per 2000ms (2 committed writes so far + 1 pending)
    expect(spy.setItemCalls).toBe(2);
    expect(saver.hasPending()).toBe(true);

    // Flushing persists the latest 5500ms timer snapshot immediately
    expect(saver.flush()).toBe(true);
    expect(spy.setItemCalls).toBe(3);
    expect(saver.hasPending()).toBe(false);

    const restored = loadRun("player-throttle", spy.storage);
    expect(restored?.timers.analysis).toBe(5500);
    expect(restored?.ui["global:voice"]).toBeCloseTo(5.5, 5);
  });

  test("meaningful transitions persist immediately and cancel redundant trailing timer writes", () => {
    const clock = createFakeClock();
    const spy = createSpyStorage();
    const saver = createSnapshotSaver({
      delayMs: 2000,
      write: (run) => saveRun(run, spy.storage),
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
    });

    let run = advanceRun(newRun("player-transition"), { type: "start" });
    run = { ...run, state: { ...run.state, phase: "office", officeEntered: true }, timers: { ...run.timers, analysis: 400 } };
    saver.scheduleSave(run);
    expect(spy.setItemCalls).toBe(0);
    expect(saver.hasPending()).toBe(true);

    // Meaningful action (choice / state transition) commits synchronously right away
    run = advanceRun(run, { type: "think", to: "ask" });
    expect(saver.saveImmediate(run)).toBe(true);
    expect(spy.setItemCalls).toBe(1);
    expect(saver.hasPending()).toBe(false);
    expect(clock.pendingTimers()).toBe(0);

    // Advancing past the old delay window triggers no extra duplicate write
    clock.advanceBy(3000);
    expect(spy.setItemCalls).toBe(1);
    expect(loadRun("player-transition", spy.storage)?.state.view).toBe("ask");
  });

  test("flush persists partial timer progress on exit/hide, and cancel prevents post-finish writes", () => {
    const clock = createFakeClock();
    const spy = createSpyStorage();
    const saver = createSnapshotSaver({
      delayMs: 2000,
      write: (run) => saveRun(run, spy.storage),
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
    });

    let run = advanceRun(newRun("player-flush"), { type: "start" });
    run = { ...run, timers: { ...run.timers, analysis: 1350 } };
    saver.scheduleSave(run);
    expect(spy.setItemCalls).toBe(0);

    // Simulate visibilitychange(hidden) / pagehide flush before 2000ms elapses
    saver.flush();
    expect(spy.setItemCalls).toBe(1);
    expect(loadRun("player-flush", spy.storage)?.timers.analysis).toBe(1350);

    // Calling flush again while clean performs no redundant write
    saver.flush();
    expect(spy.setItemCalls).toBe(1);

    // Simulate pending tick followed by finish()/cancel()
    saver.scheduleSave({ ...run, timers: { ...run.timers, analysis: 1450 } });
    saver.cancel();
    clock.advanceBy(5000);
    expect(spy.setItemCalls).toBe(1);
    expect(spy.storage.getItem(storageKey("player-flush"))).not.toContain("1450");
  });

  test("runtime.tsx wires throttled timer ticks with immediate lifecycle flush hooks", () => {
    const runtimeSource = readFileSync(
      join(import.meta.dir, "../src/features/training-evaluation/runtime.tsx"),
      "utf8",
    );
    expect(runtimeSource).toContain("createSnapshotSaver");
    expect(runtimeSource).toContain("scheduleSave");
    expect(runtimeSource).toContain("saveImmediate");
    expect(runtimeSource).toContain("visibilitychange");
    expect(runtimeSource).toContain("pagehide");
    expect(runtimeSource).toContain("beforeunload");
    expect(runtimeSource).toContain("saver?.flush()");
    expect(runtimeSource).toContain("applyTick(r => r, true)");
  });
});
