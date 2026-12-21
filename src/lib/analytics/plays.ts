/**
 * Play reporting for the admin dashboard: every game reports the same three moments
 * (start, progress, finish) through one tracker. Events wait in a per-account queue and are
 * sent only while that account is signed in, so activity never moves between accounts.
 */
import { supabase } from "@/integrations/supabase/client";
import { randomUuid } from "@/lib/random-uuid";
import { enqueuePlay, toPlayEvent, type PlayEvent, type PlayFinish, type PlayProgress } from "./playsCore";
export type { PlayFinish, PlayProgress, PlayResult } from "./playsCore";

const queueKey = (uid: string) => `ta-plays-v1:${uid}`;
const currentKey = (uid: string, game: string) => `ta-play-current-v1:${uid}:${game}`;
const read = <T,>(key: string, fallback: T): T => { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; } };
const write = (key: string, value: unknown) => { try { if (value == null || (Array.isArray(value) && !value.length)) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } };

function queue(uid: string, ev: PlayEvent | null) {
  if (!uid || !ev) return;
  write(queueKey(uid), enqueuePlay(read<PlayEvent[]>(queueKey(uid), []), ev));
  void flushPlays(uid);
}

const flushing = new Set<string>();
const retry = new Map<string, number>();
const attempts = new Map<string, number>();
export async function flushPlays(uid: string): Promise<void> {
  if (!uid || flushing.has(uid)) return;
  flushing.add(uid);
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user.id !== uid) return; // keep events for their owner
    for (const ev of read<PlayEvent[]>(queueKey(uid), [])) {
      const { error } = await (supabase.rpc as unknown as (fn: string, args: Record<string, unknown>) => Promise<{ error: { code?: string } | null }>)("report_play", {
        _play_id: ev.play_id, _game: ev.game, _event: ev.event, _step: ev.step ?? null, _steps: ev.steps ?? null, _step_label: ev.step_label ?? null,
        _result: ev.result ?? null, _score: ev.score ?? null, _score_max: ev.score_max ?? null, _ending: ev.ending ?? null,
      });
      if (error && error.code !== "22023") throw error; // invalid events are dropped, others retried
      write(queueKey(uid), read<PlayEvent[]>(queueKey(uid), []).filter((e) => !(e.play_id === ev.play_id && e.event === ev.event && e.step === ev.step)));
    }
    attempts.delete(uid);
  } catch {
    const n = (attempts.get(uid) ?? 0) + 1;
    attempts.set(uid, n);
    window.clearTimeout(retry.get(uid));
    retry.set(uid, window.setTimeout(() => void flushPlays(uid), Math.min(300000, 2000 * 2 ** Math.min(n, 8))));
  } finally {
    flushing.delete(uid);
  }
  if (!attempts.has(uid) && read<PlayEvent[]>(queueKey(uid), []).length) void flushPlays(uid);
}

/**
 * One tracker per game and account. The current play id survives reloads, so a resumed
 * game keeps reporting to the same play; start() always opens a new play.
 */
export function playTracker(uid: string, game: string) {
  const current = () => read<string | null>(currentKey(uid, game), null);
  const ensure = () => current() ?? start();
  function start() {
    const id = randomUuid();
    write(currentKey(uid, game), id);
    queue(uid, toPlayEvent(id, game, "start"));
    return id;
  }
  return {
    start,
    progress(p: PlayProgress) { queue(uid, toPlayEvent(ensure(), game, "progress", p)); },
    finish(f: PlayFinish) {
      const id = current();
      if (!id) return; // a finished play is never reported twice
      queue(uid, toPlayEvent(id, game, "finish", f));
      write(currentKey(uid, game), null);
    },
  };
}

if (typeof window !== "undefined") {
  const resume = async () => {
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user.id;
    if (uid) { attempts.delete(uid); window.clearTimeout(retry.get(uid)); void flushPlays(uid); }
  };
  window.addEventListener("online", () => void resume());
  window.addEventListener("load", () => void resume());
}
