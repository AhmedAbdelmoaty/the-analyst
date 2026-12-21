import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { batchRequest, parseBatch, parseServiceAccount, signedAssertion, validProperty, validRange, type Traffic } from "./ga.ts";

// Admin-only, read-only GA4 summary (channels, sources, devices, countries) for the dashboard's Visits page.
// The service-account key stays in function secrets; the browser only ever receives aggregated counts.

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const CACHE_MS = 60 * 60 * 1000;
const cache = new Map<string, { at: number; data: Traffic }>();
let token: { value: string; until: number } | null = null;

async function accessToken(): Promise<string> {
  if (token && token.until > Date.now() + 60_000) return token.value;
  const sa = parseServiceAccount(Deno.env.get("GA4_SERVICE_ACCOUNT_JSON"));
  const response = await fetch(sa.token_uri ?? "https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: await signedAssertion(sa) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || typeof data.access_token !== "string") throw new Error("ga_auth_failed");
  token = { value: data.access_token, until: Date.now() + Math.min(3600, Number(data.expires_in) || 3600) * 1000 };
  return token.value;
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return json({});
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const header = req.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);
  try {
    const url = Deno.env.get("SUPABASE_URL"), serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ error: "not_configured" }, 503);
    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: auth, error: authError } = await db.auth.getUser(header.slice(7));
    if (authError || !auth.user) return json({ error: "unauthorized" }, 401);
    const { data: isAdmin, error: roleError } = await db.rpc("has_role", { _user_id: auth.user.id, _role: "admin" });
    if (roleError) return json({ error: "read_failed" }, 500);
    if (isAdmin !== true) return json({ error: "forbidden" }, 403);

    const input = await req.json().catch(() => ({})) as Record<string, unknown>;
    const range = validRange(input.from, input.to);
    const property = validProperty(Deno.env.get("GA4_PROPERTY_ID"));
    const key = `${property}|${range.from}|${range.to}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return json({ ...hit.data, cachedAt: new Date(hit.at).toISOString() });

    const response = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${property}:batchRunReports`, {
      method: "POST", headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify(batchRequest(range)),
    });
    if (response.status === 403) return json({ error: "ga_forbidden" }, 502);
    if (!response.ok) return json({ error: "ga_failed" }, 502);
    const data = parseBatch(await response.json());
    const at = Date.now();
    cache.set(key, { at, data });
    if (cache.size > 50) cache.delete(cache.keys().next().value!);
    return json({ ...data, cachedAt: new Date(at).toISOString() });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "invalid_range") return json({ error: code }, 400);
    if (code === "not_configured") return json({ error: code }, 503);
    if (code === "ga_auth_failed") return json({ error: code }, 502);
    return json({ error: "failed" }, 500);
  }
}

if (import.meta.main) Deno.serve(handler);
