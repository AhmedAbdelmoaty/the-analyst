import { useCallback } from "react";
import { useLocation, useNavigate, type NavigateFunction } from "react-router-dom";

/** Marks a game opened from the hub, so leaving it can step back to that hub entry instead of stacking another. */
export const FROM_HUB = { fromHub: true } as const;

/** Returns to the hub: Back to the hub entry the game was opened from, otherwise replace this entry with /app. */
export function leaveToHub(navigate: NavigateFunction, state: unknown) {
  if ((state as { fromHub?: boolean } | null)?.fromHub) navigate(-1);
  else navigate("/app", { replace: true });
}

/** Return to the authenticated game catalog after synchronously saving/pausing the current game. */
export function useGamePlatformExit(beforeExit?: () => void) {
  const navigate = useNavigate();
  const { state } = useLocation();
  return useCallback(() => {
    beforeExit?.();
    leaveToHub(navigate, state);
  }, [beforeExit, navigate, state]);
}
