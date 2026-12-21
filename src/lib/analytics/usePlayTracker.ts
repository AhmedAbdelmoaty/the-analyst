import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type { GameId } from "@/features/discovery/catalog";
import { playTracker } from "./plays";

/** The signed-in player's tracker for one game; reports nothing when signed out. */
export function usePlayTracker(game: GameId) {
  const { user } = useAuth();
  const uid = user?.id ?? "";
  return useMemo(() => uid ? playTracker(uid, game) : { start: () => "", progress: () => {}, finish: () => {} }, [uid, game]);
}
