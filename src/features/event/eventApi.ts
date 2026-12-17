import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export const EVENT_GAME_ROUTE = "/games/training-evaluation";
export const IMP_RED = "#A61E25";
export const FAST_TRACK_KEY = "analyst-event-fasttrack";

export type Winner = { rank: number; name: string };
export type PublicState = { started_at: string | null; revealed_at: string | null; reveal_step: number; revealed: boolean; count: number; finished: number; now: string; winners?: Winner[] };

const rpc = supabase.rpc.bind(supabase) as unknown as (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;

export const eventJoin = () => rpc("event_join");
export const eventSubmit = (claim: string | null, evidence: string | null) => rpc("event_submit", { _claim: claim ?? "", _evidence: evidence ?? "" });
export const adminStart = () => rpc("event_admin_start");
export const adminReveal = (step: number) => rpc("event_admin_reveal", { _step: step });
export const adminAnnounce = () => rpc("event_admin_announce");
export const eventCallEnded = () => rpc("event_call_ended");
export const eventBegin = () => rpc("event_begin");
export const ANNOUNCE_AFTER_MS = 5 * 60 * 1000;
export const adminExport = () => rpc("event_admin_export");
export const adminHistory = () => rpc("event_admin_history");

/** Live challenge status: refetches on every change to the single challenge row (and every 10s for the player count). */
export function usePublicState(pollMs = 10000) {
  const [state, setState] = useState<PublicState | null>(null);
  const load = useCallback(async () => { const { data } = await rpc("event_public_state"); if (data) setState(data as PublicState); }, []);
  useEffect(() => {
    void load();
    const ch = supabase.channel(`event-challenge-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "event_challenge" }, () => void load()).subscribe();
    const t = window.setInterval(load, pollMs);
    return () => { supabase.removeChannel(ch); window.clearInterval(t); };
  }, [load, pollMs]);
  return { state, reload: load };
}

export const placeName = (r: number) => r === 1 ? "المركز الأول" : r === 2 ? "المركز الثاني" : r === 3 ? "المركز الثالث" : `المركز ${r}`;
