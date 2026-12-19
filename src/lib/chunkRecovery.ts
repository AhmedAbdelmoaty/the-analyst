import { lazy, type ComponentType } from "react";

/*
 * Each page is a separate hashed file that a publish replaces. Two layers keep a publish from ever reaching the
 * player:
 * 1. warmPages(): shortly after the app opens, the main pages are loaded into memory, so moving between the hub
 *    and the games never asks the host for a file again in this session.
 * 2. If a file still fails (a page outside the warm set, or the network dropped mid-download) and the player is
 *    online, the page silently reloads once onto the current version. Only a second failure, or being offline,
 *    shows AppErrorBoundary's connection message.
 */
const KEY = "analyst-chunk-reload-at";
const WINDOW_MS = 30_000;
const warm: Array<() => Promise<unknown>> = [];

export function isChunkLoadError(error: unknown) {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? "");
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading (CSS )?chunk|Unable to preload CSS|is not a valid JavaScript MIME type/i.test(text);
}

const online = () => typeof navigator === "undefined" || navigator.onLine !== false;

/** Silently reloads once per window while online; returns false when it did not reload. */
export function reloadOnce() {
  if (!online()) return false;
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < WINDOW_MS) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch { /* storage blocked: still reload once */ }
  window.location.reload();
  return true;
}

/** React.lazy that recovers from a file that failed to load. `preload` adds the page to warmPages(). */
export function lazyPage<T extends ComponentType<object>>(factory: () => Promise<{ default: T }>, preload = false) {
  if (preload) warm.push(factory);
  return lazy(() => factory().catch((error) => {
    if (isChunkLoadError(error) && reloadOnce()) return new Promise<{ default: T }>(() => {});
    throw error;
  }));
}

/** Loads the preload pages in the background once the first screen has settled. */
export function warmPages() {
  const run = () => { for (const load of warm) void load().catch(() => {}); };
  const later = () => window.setTimeout(run, 2500);
  if (document.readyState === "complete") later(); else window.addEventListener("load", later, { once: true });
}

/** Vite reports failed preloads of nested imports here (game screens, asset loaders). */
export function installChunkRecovery() {
  window.addEventListener("vite:preloadError", (event) => {
    if (reloadOnce()) event.preventDefault();
  });
}
