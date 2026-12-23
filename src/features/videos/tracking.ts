/**
 * Owner-bound view reporting for the admin dashboard (report_video RPC). Best effort: a failed or missing
 * report never affects playback, and nothing is sent without a signed-in account.
 */
import { supabase } from "@/integrations/supabase/client";
import { randomUuid } from "@/lib/random-uuid";

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ error: { code?: string } | null }>;
let unavailable = false;

export function startVideoView(video: string) {
  const viewId = randomUuid();
  let completed = false;
  const send = (event: "start" | "complete") => {
    if (unavailable) return;
    void (supabase.rpc as unknown as Rpc).call(supabase, "report_video", { _view_id: viewId, _video: video, _event: event })
      .then(({ error }) => { if (error?.code === "PGRST202" || error?.code === "42883") unavailable = true; }, () => {});
  };
  return {
    start: () => send("start"),
    /** Counts as completed once, at 90%: the same point where the card shows «اتشاف». */
    progress: (seconds: number, duration: number) => {
      if (completed || !duration || seconds / duration < .9) return;
      completed = true; send("complete");
    },
  };
}
