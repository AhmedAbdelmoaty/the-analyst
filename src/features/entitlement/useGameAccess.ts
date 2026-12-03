import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type GameAccessSnapshot = {
  enforcement: boolean | null;
  entitled: boolean | null;
  expiresAt: string | null;
};

/**
 * Reads the server-owned access snapshot (public.my_game_access).
 * Only an explicit server OFF opens development access. An unavailable flag is
 * unknown, so annual routes show a retry state instead of bypassing future enforcement.
 */
export function useGameAccess() {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const generation = useRef(0);
  const [state, setState] = useState<{ owner: string | null; data: GameAccessSnapshot | null; loading: boolean }>({
    owner: null, data: null, loading: false,
  });

  const refresh = useCallback(async () => {
    const revision = ++generation.current;
    if (!userId || authLoading) return;
    setState((s) => ({ owner: userId, data: s.owner === userId ? s.data : null, loading: true }));
    try {
      const { data, error } = await (supabase.rpc as CallableFunction)("my_game_access");
      if (error) throw error;
      const d = data as { enforcement?: unknown; entitled?: unknown; expires_at?: unknown } | null;
      const snapshot: GameAccessSnapshot = {
        enforcement: typeof d?.enforcement === 'boolean' ? d.enforcement : null,
        entitled: typeof d?.entitled === "boolean" ? d.entitled : null,
        expiresAt: typeof d?.expires_at === "string" ? d.expires_at : null,
      };
      if (revision === generation.current) setState({ owner: userId, data: snapshot, loading: false });
    } catch {
      if (revision === generation.current) {
        setState({ owner: userId, data: { enforcement: null, entitled: null, expiresAt: null }, loading: false });
      }
    }
  }, [userId, authLoading]);

  useEffect(() => {
    const gen = generation;
    void refresh();
    return () => { gen.current++; };
  }, [refresh]);

  const current = state.owner === userId ? state : { data: null, loading: false };
  return { snapshot: current.data, loading: current.loading, refresh };
}
