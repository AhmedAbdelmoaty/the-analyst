// Pure helpers for the admin-traffic function: no Deno or network imports, so tests can load them.

export type Row = { name: string; sessions: number };
export type Traffic = { total: number; channels: Row[]; sources: Row[]; devices: Row[]; countries: Row[] };
export type ServiceAccount = { client_email: string; private_key: string; token_uri?: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86_400_000;

/** Accepts only a real YYYY-MM-DD range of at most 400 days, not in the future beyond tomorrow. */
export function validRange(from: unknown, to: unknown, now = Date.now()): { from: string; to: string } {
  if (typeof from !== "string" || typeof to !== "string" || !DATE.test(from) || !DATE.test(to)) throw new Error("invalid_range");
  const a = Date.parse(from + "T00:00:00Z"), b = Date.parse(to + "T00:00:00Z");
  if (!Number.isFinite(a) || !Number.isFinite(b) || a > b || b - a > 400 * DAY || b > now + 2 * DAY || a < Date.parse("2024-01-01T00:00:00Z")) throw new Error("invalid_range");
  return { from, to };
}

export function parseServiceAccount(raw: string | undefined): ServiceAccount {
  if (!raw) throw new Error("not_configured");
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error("not_configured"); }
  const v = value as Partial<ServiceAccount>;
  if (typeof v?.client_email !== "string" || typeof v.private_key !== "string" || !v.private_key.includes("PRIVATE KEY")) throw new Error("not_configured");
  return { client_email: v.client_email, private_key: v.private_key, token_uri: typeof v.token_uri === "string" ? v.token_uri : undefined };
}

export function validProperty(raw: string | undefined): string {
  if (!raw || !/^\d{5,15}$/.test(raw.trim())) throw new Error("not_configured");
  return raw.trim();
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const text = (s: string) => b64url(new TextEncoder().encode(s));

export function pemToDer(pem: string): Uint8Array<ArrayBuffer> {
  const body = pem.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "").replace(/\s+/g, "");
  return Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
}

/** Signed RS256 JWT assertion for Google's OAuth token endpoint (read-only Analytics scope). */
export async function signedAssertion(sa: ServiceAccount, nowSeconds = Math.floor(Date.now() / 1000)): Promise<string> {
  const header = text(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = text(JSON.stringify({
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/analytics.readonly",
    aud: sa.token_uri ?? "https://oauth2.googleapis.com/token", iat: nowSeconds, exp: nowSeconds + 3600,
  }));
  const key = await crypto.subtle.importKey("pkcs8", pemToDer(sa.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claims}`)));
  return `${header}.${claims}.${b64url(signature)}`;
}

const report = (dimension: string, limit: number) => ({ dimensions: [{ name: dimension }], metrics: [{ name: "sessions" }], orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit });

/** One batch call: channel group, source, device and country, each ranked by sessions. */
export function batchRequest(range: { from: string; to: string }) {
  const dateRanges = [{ startDate: range.from, endDate: range.to }];
  return { requests: [report("sessionDefaultChannelGroup", 10), report("sessionSource", 8), report("deviceCategory", 5), report("countryId", 8)].map((r) => ({ ...r, dateRanges, metricAggregations: ["TOTAL"] })) };
}

type GaReport = { rows?: { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }[]; totals?: { metricValues?: { value?: string }[] }[] };

const rows = (r: GaReport | undefined): Row[] => (r?.rows ?? [])
  .map((row) => ({ name: String(row.dimensionValues?.[0]?.value ?? "").slice(0, 80), sessions: Math.max(0, Math.round(Number(row.metricValues?.[0]?.value ?? 0)) || 0) }))
  .filter((row) => row.name && row.sessions > 0);

export function parseBatch(data: { reports?: GaReport[] }): Traffic {
  const [channels, sources, devices, countries] = data.reports ?? [];
  const total = Math.round(Number(channels?.totals?.[0]?.metricValues?.[0]?.value ?? 0)) || rows(channels).reduce((s, r) => s + r.sessions, 0);
  return { total, channels: rows(channels), sources: rows(sources), devices: rows(devices), countries: rows(countries) };
}
