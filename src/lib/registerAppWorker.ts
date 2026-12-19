import { registerSW } from 'virtual:pwa-register';
import { isGameRoute } from './gameRoutes';

/**
 * Installed-app updates. Pages are network-first and new workers skip waiting (vite.config.ts), so a publish is
 * picked up on the next open without a prompt. The pending/apply path below only runs if a worker ever waits
 * again (an older worker still installed on a device); it keeps that update away from a game on screen.
 */
let pending = false;
let apply: ((reload?: boolean) => Promise<void>) | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const inRound = () => isGameRoute(location.pathname);

/*
 * An installed app often reopens straight onto the game route the player left. If an update that is found
 * there always waited for the player to leave the game, an app that is closed from inside a game would keep
 * reopening on the old version. Until the player touches this page (a tap, a key, focus moving into a game
 * frame, or the app going to the background) nothing has been played in it yet, so the update applies at once:
 * saved progress lives in storage and the game restores it after the reload.
 */
const BOOT_WINDOW_MS = 15000;
let touched = false;
if (typeof window !== 'undefined') {
  const markTouched = () => { touched = true; };
  window.addEventListener('pointerdown', markTouched, { once: true, capture: true });
  window.addEventListener('keydown', markTouched, { once: true, capture: true });
  window.addEventListener('blur', markTouched, { once: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') markTouched(); });
  window.setTimeout(markTouched, BOOT_WINDOW_MS);
}
const untouchedBoot = () => !touched;

export const isUpdatePending = () => pending;
export function subscribeUpdate(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

/** Applies a pending update now (reloads). Callers must have saved the round first. */
export function applyPendingUpdate() {
  if (!pending || !apply) return false;
  void apply(true);
  return true;
}
/** Applies a pending update only when no round is on screen, or when the app has just opened untouched. */
export function applyUpdateIfSafe() {
  if (!inRound() || untouchedBoot()) return applyPendingUpdate();
  return false;
}

const blocked = () => {
  const host = window.location.hostname;
  return !import.meta.env.PROD || window !== window.top || /^id-preview--|^preview--/.test(host) || host === 'lovableproject.com' || host.endsWith('.lovableproject.com') || host === 'lovableproject-dev.com' || host.endsWith('.lovableproject-dev.com') || host === 'beta.lovable.dev' || host.endsWith('.beta.lovable.dev') || new URLSearchParams(location.search).get('sw') === 'off';
};
export function registerAppWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (blocked()) {
    navigator.serviceWorker.getRegistrations().then(registrations => registrations.filter(r => r.active?.scriptURL.endsWith('/sw.js') || r.installing?.scriptURL.endsWith('/sw.js') || r.waiting?.scriptURL.endsWith('/sw.js')).forEach(r => void r.unregister()));
    return;
  }
  apply = registerSW({
    immediate: true,
    onNeedRefresh() { pending = true; emit(); applyUpdateIfSafe(); },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => { if (document.visibilityState === 'visible') void reg.update().catch(() => {}); };
      document.addEventListener('visibilitychange', check);
      window.addEventListener('pageshow', check);
      window.setInterval(check, 30 * 60 * 1000);
    },
  });
}
