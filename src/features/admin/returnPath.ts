/** Where to go after sign-in when an admin page was opened signed out. Navigation only: the server checks the role on every admin request. */
const KEY = "ta-admin-return-v1";
const ALLOWED = /^\/admin(\/[a-z0-9-]+)*$/;

export function rememberAdminReturn(path: string) {
  if (!ALLOWED.test(path)) return;
  try { sessionStorage.setItem(KEY, path); } catch { /* storage unavailable */ }
}

export function takeAdminReturn(): string | null {
  try {
    const path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return path && ALLOWED.test(path) ? path : null;
  } catch { return null; }
}
