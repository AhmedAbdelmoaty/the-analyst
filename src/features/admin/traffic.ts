/** Traffic sources from GA4 via the admin-only `admin-traffic` Edge Function (aggregated counts only). */
import { supabase } from "@/integrations/supabase/client";
import { countryName } from "./format";

export type TrafficRow = { name: string; sessions: number };
export type Traffic = { total: number; channels: TrafficRow[]; sources: TrafficRow[]; devices: TrafficRow[]; countries: TrafficRow[]; cachedAt?: string };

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

const CHANNELS: Record<string, string> = {
  "Direct": "مباشر", "Organic Search": "بحث جوجل", "Paid Search": "إعلانات البحث", "Organic Social": "التواصل الاجتماعي",
  "Paid Social": "إعلانات التواصل الاجتماعي", "Referral": "مواقع أخرى", "Email": "البريد الإلكتروني", "Organic Video": "فيديو",
  "Paid Video": "إعلانات الفيديو", "Display": "إعلانات مصوّرة", "Cross-network": "حملات متعددة", "Organic Shopping": "التسوق",
  "Paid Shopping": "إعلانات التسوق", "Paid Other": "إعلانات أخرى", "SMS": "رسائل نصية", "Mobile Push Notifications": "إشعارات الجوال",
  "Affiliates": "شركاء", "Audio": "صوت", "Unassigned": "غير محدد",
};
const DEVICES: Record<string, string> = { mobile: "الجوال", desktop: "الكمبيوتر", tablet: "الجهاز اللوحي", "smart tv": "التلفاز" };
const SOURCES: Record<string, string> = {
  "(direct)": "مباشر", "(not set)": "غير محدد", google: "جوجل", "m.facebook.com": "فيسبوك", "l.facebook.com": "فيسبوك",
  "lm.facebook.com": "فيسبوك", "facebook.com": "فيسبوك", fb: "فيسبوك", facebook: "فيسبوك", "l.instagram.com": "إنستجرام", instagram: "إنستجرام",
  "linkedin.com": "لينكدإن", "lnkd.in": "لينكدإن", whatsapp: "واتساب", "wa.me": "واتساب", "web.whatsapp.com": "واتساب", bing: "بينج",
  "youtube.com": "يوتيوب", "m.youtube.com": "يوتيوب", "t.co": "إكس (تويتر)", "chatgpt.com": "ChatGPT",
};

export const channelLabel = (name: string) => CHANNELS[name] ?? name;
export const deviceLabel = (name: string) => DEVICES[name.toLowerCase()] ?? name;
export const sourceLabel = (name: string) => SOURCES[name.toLowerCase()] ?? name;
export const trafficCountry = (code: string) => (/^[A-Z]{2}$/.test(code) ? countryName(code) : code === "(not set)" ? "غير محدد" : code);

/** Merges rows that share a display label (several Facebook hosts become one row), largest first. */
export function labelled(rows: TrafficRow[], label: (name: string) => string, limit = 6): TrafficRow[] {
  const merged = new Map<string, number>();
  for (const r of rows) merged.set(label(r.name), (merged.get(label(r.name)) ?? 0) + r.sessions);
  return [...merged].map(([name, sessions]) => ({ name, sessions })).sort((a, b) => b.sessions - a.sessions).slice(0, limit);
}
