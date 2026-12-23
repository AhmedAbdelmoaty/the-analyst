import type { GameAccessSnapshot } from "@/features/entitlement/useGameAccess";
import { isGameComingSoon } from "@/features/discovery/availability";
import { cardAccess } from "@/features/platform-shell/accessPresentation";
import type { CatalogVideo } from "./catalog";

export type VideoAccessState = "soon" | "allow" | "deny" | "verify";

/** Videos follow the games' rules exactly: Coming Soon lock first, then the server's plan snapshot; admins open everything. */
export function videoAccess(video: Pick<CatalogVideo, "tier" | "locked">, isAdmin: boolean, snapshot: GameAccessSnapshot | null) {
  if (isGameComingSoon(video, isAdmin)) return { state: "soon" as VideoAccessState, label: "Coming Soon", action: "Coming Soon" };
  const access = cardAccess(video, { status: "new" }, isAdmin ? { enforcement: false, entitled: true, expiresAt: null } : snapshot);
  return { state: access.decision as VideoAccessState, label: video.tier === "free" ? null : access.label, action: access.decision === "allow" ? null : access.action };
}
