import { supabase } from "@/integrations/supabase/client";
import { videoFile, type CatalogVideo, type VideoOrientation, type VideoQuality } from "./catalog";

/** Portrait phones get the vertical cut; tablets, desktops and turned phones get the wide one. */
export function preferredOrientation(): VideoOrientation {
  if (typeof window === "undefined") return "landscape";
  return window.matchMedia("(orientation: portrait) and (max-width: 820px)").matches ? "portrait" : "landscape";
}

type NetInfo = { saveData?: boolean; effectiveType?: string; downlink?: number };
/** Full HD unless the connection says it is slow or the person asked to save data. */
export function preferredQuality(): VideoQuality {
  const net = (navigator as Navigator & { connection?: NetInfo }).connection;
  if (!net) return "1080";
  if (net.saveData) return "720";
  if (net.effectiveType && ["slow-2g", "2g", "3g"].includes(net.effectiveType)) return "720";
  // Full HD averages about 1.3 Mbps; below 1.5 Mbps measured, start lighter (a stall also steps down).
  if (typeof net.downlink === "number" && net.downlink > 0 && net.downlink < 1.5) return "720";
  return "1080";
}

const BUCKET = "platform-videos";
/** Signed links last long enough for one viewing session and are useless once shared later. */
const SIGNED_SECONDS = 60 * 60;

/** Resolves a playable URL. Annual videos need a server-signed link, which only admins and active subscribers receive. */
export async function videoUrl(video: CatalogVideo, orientation: VideoOrientation, quality: VideoQuality): Promise<string | null> {
  const file = videoFile(orientation, quality);
  if (video.tier === "free") return `/videos/${video.folder}/${file}`;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(`${video.folder}/${file}`, SIGNED_SECONDS);
  return error || !data?.signedUrl ? null : data.signedUrl;
}
