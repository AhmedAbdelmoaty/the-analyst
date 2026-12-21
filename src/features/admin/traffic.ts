/** Traffic from GA4 via the admin-only `admin-traffic` Edge Function: aggregated counts, names exactly as GA sends them. */
import { supabase } from "@/integrations/supabase/client";

export type TrafficRow = { name: string; sessions: number };
export type Traffic = { total: number; channels: TrafficRow[]; devices: TrafficRow[]; countries: TrafficRow[]; cachedAt?: string };

export async function fetchTraffic(from: string, to: string): Promise<Traffic | null> {
  const { data, error } = await supabase.functions.invoke("admin-traffic", { body: { from, to } });
  if (error) {
    // Not linked yet (no secrets, or the function is not deployed): the page shows a placeholder instead of an error.
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status === 503 || status === 404 || /not found|failed to send/i.test(error.message)) return null;
    throw error;
  }
  return data as Traffic;
}
