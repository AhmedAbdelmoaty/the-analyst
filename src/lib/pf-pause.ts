/**
 * Real game pause: freezes every page timer (dialogue typing, auto-advance,
 * audio safety/fallback timers), media elements and Web Audio contexts in place,
 * then resumes them with their exact remaining time. No component is reset.
 *
 * Virtualised while the /play chunk is mounted; `uninstallPFPause()` restores all
 * native globals and clears tracked timers/media/audio contexts on exit.
 */
type Fn = (...args: unknown[]) => void;
interface VTimer { cb: Fn; args: unknown[]; delay: number; remaining: number; startedAt: number; native: number | null; repeat: boolean }

interface Natives {
  setTimeout: typeof window.setTimeout;
  clearTimeout: typeof window.clearTimeout;
  setInterval: typeof window.setInterval;
  clearInterval: typeof window.clearInterval;
  play: HTMLMediaElement["play"];
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

const g = window as unknown as { __pfNatives?: Natives };
const captureNatives = (): Natives => ({
  setTimeout: window.setTimeout,
  clearTimeout: window.clearTimeout,
  setInterval: window.setInterval,
  clearInterval: window.clearInterval,
  play: HTMLMediaElement.prototype.play,
  AudioContext: window.AudioContext,
  webkitAudioContext: (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext,
});
if (!g.__pfNatives) g.__pfNatives = captureNatives();

const getNatives = (): Natives => g.__pfNatives ?? (g.__pfNatives = captureNatives());

export const nativeSetTimeout: typeof window.setTimeout = ((...args: Parameters<typeof window.setTimeout>) =>
  getNatives().setTimeout.apply(window, args)) as typeof window.setTimeout;
export const nativeClearTimeout: typeof window.clearTimeout = ((...args: Parameters<typeof window.clearTimeout>) =>
  getNatives().clearTimeout.apply(window, args)) as typeof window.clearTimeout;
export const nativeSetInterval: typeof window.setInterval = ((...args: Parameters<typeof window.setInterval>) =>
  getNatives().setInterval.apply(window, args)) as typeof window.setInterval;
export const nativeClearInterval: typeof window.clearInterval = ((...args: Parameters<typeof window.clearInterval>) =>
  getNatives().clearInterval.apply(window, args)) as typeof window.clearInterval;

let paused = false;
const timers = new Map<number, VTimer>();
let seq = 50_000_000;
const now = () => performance.now();

const media = new Set<HTMLMediaElement>();
const resumeMedia = new Set<HTMLMediaElement>();
const contexts = new Set<AudioContext>();
const resumeCtx = new Set<AudioContext>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function schedule(id: number, t: VTimer) {
  t.startedAt = now();
  t.native = getNatives().setTimeout.call(window, () => fire(id), Math.max(0, t.remaining));
}
function fire(id: number) {
  const t = timers.get(id);
  if (!t) return;
  t.native = null;
  if (t.repeat) { t.remaining = t.delay; if (!paused) schedule(id, t); }
  else timers.delete(id);
  t.cb(...t.args);
}
function create(cb: unknown, delay: unknown, args: unknown[], repeat: boolean): number {
  if (typeof cb !== "function") return 0;
  const d = Math.max(0, Number(delay) || 0);
  const id = ++seq;
  const t: VTimer = { cb: cb as Fn, args, delay: repeat ? Math.max(4, d) : d, remaining: repeat ? Math.max(4, d) : d, startedAt: 0, native: null, repeat };
  timers.set(id, t);
  if (!paused) schedule(id, t);
  return id;
}
function clear(id: number | undefined) {
  if (id == null) return;
  const t = timers.get(id);
  const N = getNatives();
  if (t) { if (t.native != null) N.clearTimeout.call(window, t.native); timers.delete(id); return; }
  N.clearTimeout.call(window, id); N.clearInterval.call(window, id);
}

const w = window as unknown as Record<string, unknown> & { __pfClockInstalled?: boolean };

export function installPFPause() {
  if (w.__pfClockInstalled) return;
  g.__pfNatives = captureNatives();
  const N = g.__pfNatives;
  w.__pfClockInstalled = true;
  w.setTimeout = (cb: unknown, delay?: unknown, ...args: unknown[]) => create(cb, delay, args, false);
  w.setInterval = (cb: unknown, delay?: unknown, ...args: unknown[]) => create(cb, delay, args, true);
  w.clearTimeout = clear;
  w.clearInterval = clear;
  // Media started while paused waits for resume instead of playing.
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    media.add(this);
    if (typeof this.addEventListener === "function") {
      this.addEventListener("ended", () => { media.delete(this); resumeMedia.delete(this); }, { once: true });
    }
    if (paused) { resumeMedia.add(this); return Promise.resolve(); }
    return N.play.call(this);
  };
  const track = (Ctor: typeof AudioContext | undefined, name: string) => {
    if (!Ctor) return;
    class Tracked extends Ctor {
      constructor(opts?: AudioContextOptions) {
        super(opts);
        contexts.add(this);
        if (paused) { void this.suspend?.().catch(() => {}); resumeCtx.add(this); }
      }
    }
    w[name] = Tracked;
  };
  track(N.AudioContext, "AudioContext");
  track(N.webkitAudioContext, "webkitAudioContext");
}

/** Restores native timers/media/AudioContext and clears tracked game resources on /play exit. */
export function uninstallPFPause() {
  const N = getNatives();
  const wasPaused = paused;
  paused = false;
  if (typeof document !== "undefined") document.documentElement.classList.remove("pf-paused");

  timers.forEach((t) => { if (t.native != null) N.clearTimeout.call(window, t.native); });
  timers.clear();

  media.forEach((m) => { try { m.pause(); } catch { /* noop */ } });
  media.clear();
  resumeMedia.clear();

  contexts.forEach((c) => {
    try {
      if (c.state !== "closed" && typeof c.close === "function") void c.close().catch(() => {});
    } catch { /* noop */ }
  });
  contexts.clear();
  resumeCtx.clear();

  if (w.__pfClockInstalled) {
    w.setTimeout = N.setTimeout;
    w.clearTimeout = N.clearTimeout;
    w.setInterval = N.setInterval;
    w.clearInterval = N.clearInterval;
    HTMLMediaElement.prototype.play = N.play;
    if (N.AudioContext) w.AudioContext = N.AudioContext;
    if (N.webkitAudioContext) w.webkitAudioContext = N.webkitAudioContext;
    w.__pfClockInstalled = false;
  }

  if (wasPaused) emit();
}

installPFPause();

export const isGamePaused = () => paused;
export function subscribePause(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

export function getPFPauseDebugCounts() {
  return {
    installed: Boolean(w.__pfClockInstalled),
    paused,
    timers: timers.size,
    media: media.size,
    resumeMedia: resumeMedia.size,
    contexts: contexts.size,
    resumeCtx: resumeCtx.size,
    listeners: listeners.size,
  };
}

export function pauseGame() {
  if (!w.__pfClockInstalled) installPFPause();
  if (paused) return;
  paused = true;
  const N = getNatives();
  const t0 = now();
  timers.forEach((t) => {
    if (t.native == null) return;
    N.clearTimeout.call(window, t.native);
    t.native = null;
    t.remaining = Math.max(0, t.remaining - (t0 - t.startedAt));
  });
  document.querySelectorAll("audio,video").forEach((el) => media.add(el as HTMLMediaElement));
  media.forEach((m) => {
    if (!m.paused && !m.ended) { try { m.pause(); resumeMedia.add(m); } catch { /* noop */ } }
  });
  contexts.forEach((c) => { if (c.state === "running") { resumeCtx.add(c); void c.suspend?.().catch(() => {}); } });
  try { window.speechSynthesis?.pause(); } catch { /* noop */ }
  document.documentElement.classList.add("pf-paused");
  emit();
}

export function resumeGame() {
  if (!paused) return;
  paused = false;
  const N = getNatives();
  document.documentElement.classList.remove("pf-paused");
  resumeCtx.forEach((c) => { void c.resume?.().catch(() => {}); });
  resumeCtx.clear();
  resumeMedia.forEach((m) => { if (m.isConnected || m.src) void N.play.call(m).catch(() => {}); });
  resumeMedia.clear();
  try { window.speechSynthesis?.resume(); } catch { /* noop */ }
  timers.forEach((t, id) => { if (t.native == null) schedule(id, t); });
  emit();
}

/** Ending a round: drop everything queued for resume so nothing restarts. */
export function discardPausedWork(clearTimers = false) {
  const N = getNatives();
  if (clearTimers) {
    timers.forEach((t) => { if (t.native != null) N.clearTimeout.call(window, t.native); });
    timers.clear();
  }
  resumeMedia.clear();
  resumeCtx.clear();
}
