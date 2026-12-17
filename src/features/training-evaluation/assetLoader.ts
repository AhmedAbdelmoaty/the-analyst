// Full pre-download of every Training Evaluation audio file and scene image before the player can start,
// so nothing depends on the network while the dialogue plays. Voices/sounds are kept as in-memory blobs.
import parkingWhistleAsset from "./assets/parking-whistle.mp3.asset.json";
import streetTrafficAsset from "./assets/street-traffic.mp3.asset.json";
import { ATTENDANT, CHARACTERS, CINE, preloadAll } from "./cinematic";
import { useSyncExternalStore } from "react";

const AUDIO = "/game-audio/";
export const VOICE_FILES = [
  "player-1.mp3", "player-2.mp3", "sayes-ask.mp3", "sayes-fifty-loss-1.mp3",
  "sayes-fifty-loss-2.mp3", "sayes-fifty-loss-3.mp3", "sayes-fifty.mp3", "sayes-later.mp3",
  "sayes-loss-1.mp3", "sayes-loss-2.mp3", "sayes-loss-3.mp3", "sayes-park.mp3",
  "sayes-popup-fifty-wrong.mp3", "sayes-popup-fifty.mp3", "sayes-popup-later.mp3", "sayes-popup-paid-correct.mp3",
  "sayes-popup-paid.mp3", "sayes-popup-ten-paid.mp3", "sayes-popup-ten.mp3", "sayes-ten.mp3",
  "sayes-timeout.mp3", "seif-brief-1.mp3", "seif-brief-2.mp3", "seif-win.mp3",
  "tarek-1.mp3", "tarek-2.mp3", "tarek-3.mp3",
] as const;
const SFX_FILES = ["bgm.mp3", "click.mp3", "page-turn.mp3", "door-open.mp3", "pop.mp3", "win.mp3", "lose.mp3", "woosh.mp3", "confirmation_001.ogg", "confirmation_002.ogg", "error_002.ogg"];

export const AUDIO_URLS: string[] = [
  ...VOICE_FILES.map((f) => `${AUDIO}${f}`),
  ...SFX_FILES.map((f) => `${AUDIO}${f}`),
  "/sounds/interaction_phone_ringtone.mp3",
  streetTrafficAsset.url,
  parkingWhistleAsset.url,
];
export const IMAGE_URLS: string[] = [...new Set<string>([
  ...Object.values(CHARACTERS), ...Object.values(ATTENDANT), ...Object.values(CINE).map((c) => c.src),
])];

const blobs = new Map<string, string>();
/** Local in-memory URL once downloaded; the network URL otherwise. */
export const assetUrl = (url: string) => blobs.get(url) ?? url;

export type AssetState = { ready: boolean; progress: number; failed: boolean };
let state: AssetState = { ready: false, progress: 0, failed: false };
let started = false;
const listeners = new Set<() => void>();
const fractions = new Map<string, number>();
const BACKOFF_MS = [0, 800, 1600, 3200, 6400, 10000];
const STALL_MS = 15000;
const set = (next: Partial<AssetState>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const report = () => {
  const total = AUDIO_URLS.length + IMAGE_URLS.length;
  let sum = 0; fractions.forEach((v) => { sum += v; });
  set({ progress: Math.min(1, sum / total) });
};

class Missing extends Error {}
async function download(url: string, isImage: boolean): Promise<void> {
  let last: unknown;
  for (const wait of BACKOFF_MS) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try {
      fractions.set(url, 0);
      // A connection that stops delivering bytes must not hang the gate: abort after STALL_MS without progress and retry.
      const ctl = new AbortController(); let stall = setTimeout(() => ctl.abort(), STALL_MS);
      const kick = () => { clearTimeout(stall); stall = setTimeout(() => ctl.abort(), STALL_MS); };
      try {
      const res = await fetch(url, { cache: "force-cache", signal: ctl.signal }); kick();
      // A definitive 404 (e.g. a Lovable-hosted file missing on a local dev server) is never going to appear: skip it.
      if (res.status === 404) throw new Missing(url);
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      const total = Number(res.headers.get("content-length")) || 0;
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = []; let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value); got += value.length; kick();
        if (total) { fractions.set(url, Math.min(0.95, got / total)); report(); }
      }
      if (total && got < total) throw new Error("truncated");
      if (isImage) await new Promise<void>((resolve, reject) => { const img = new Image(); img.onload = () => resolve(); img.onerror = () => reject(new Error("decode")); img.src = url; });
      else blobs.set(url, URL.createObjectURL(new Blob(chunks as BlobPart[], { type: res.headers.get("content-type") ?? "audio/mpeg" })));
      fractions.set(url, 1); report();
      return;
      } finally { clearTimeout(stall); }
    } catch (e) {
      if (e instanceof Missing) { fractions.set(url, 1); report(); return; }
      last = e;
    }
  }
  throw last;
}

async function run() {
  set({ failed: false });
  const jobs = [...AUDIO_URLS.map((u) => [u, false] as const), ...IMAGE_URLS.map((u) => [u, true] as const)].filter(([u]) => !(blobs.has(u) || fractions.get(u) === 1));
  let next = 0, failed = false;
  // One file that keeps failing never stops the others; the failed ones are retried by the next run (jobs skip finished files).
  const worker = async () => { while (next < jobs.length) { const [u, img] = jobs[next++]; try { await download(u, img); } catch { failed = true; } } };
  await Promise.all(Array.from({ length: 4 }, worker));
  if (failed) { set({ failed: true }); return; }
  preloadAll(IMAGE_URLS);
  set({ ready: true, progress: 1, failed: false });
}

export function startAssetLoad() { if (started || typeof window === "undefined") return; started = true; void run(); }
export function retryAssetLoad() { if (state.ready) return; started = true; void run(); }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const getAssetState = () => state;
export const useAssetLoad = () => useSyncExternalStore(subscribe, () => state, () => state);
