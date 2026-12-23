/** Per-account watch progress kept on this device: where to resume and which videos were finished. */
export interface VideoProgress { position: number; duration: number; watched: boolean }

const key = (uid: string) => `ta-video-progress-v1:${uid}`;
function readAll(uid: string): Record<string, VideoProgress> {
  try { return JSON.parse(localStorage.getItem(key(uid)) || "{}") as Record<string, VideoProgress>; } catch { return {}; }
}

export function getVideoProgress(uid: string | undefined, id: string): VideoProgress | null {
  return uid ? readAll(uid)[id] ?? null : null;
}

export function saveVideoProgress(uid: string | undefined, id: string, position: number, duration: number) {
  if (!uid || !Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0) return;
  const all = readAll(uid);
  const prev = all[id];
  const watched = Boolean(prev?.watched) || position / duration >= 0.9;
  // Near the end the next open starts from the beginning instead of the last seconds.
  all[id] = { position: position >= duration - 3 ? 0 : Math.max(0, position), duration, watched };
  try { localStorage.setItem(key(uid), JSON.stringify(all)); window.dispatchEvent(new Event("ta-video-progress")); } catch { /* storage unavailable */ }
}

/** Where playback should start: resume only a real partial watch. */
export function resumeAt(p: VideoProgress | null): number {
  return p && p.position > 5 && p.position < p.duration - 5 ? p.position : 0;
}
