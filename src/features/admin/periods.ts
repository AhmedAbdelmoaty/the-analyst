/** Report periods, computed as Cairo calendar days (YYYY-MM-DD). */
export const PLATFORM_LAUNCH = "2026-11-01";
export type PeriodKey = "today" | "7d" | "30d" | "month" | "3m" | "all" | "custom";
export type Period = { key: PeriodKey; from: string; to: string };
export const PERIOD_LABELS: Record<PeriodKey, string> = {
  today: "اليوم", "7d": "آخر 7 أيام", "30d": "آخر 30 يومًا", month: "هذا الشهر", "3m": "آخر 3 أشهر", all: "منذ البداية", custom: "فترة مخصصة…",
};

const CAIRO_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });
export const cairoToday = (now = new Date()) => CAIRO_DAY.format(now);
const toUtc = (day: string) => new Date(`${day}T00:00:00Z`);
export const addDays = (day: string, n: number) => { const d = toUtc(day); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const daysBetween = (from: string, to: string) => Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86400000) + 1;

export function periodRange(key: Exclude<PeriodKey, "custom">, today = cairoToday()): Period {
  const from = key === "today" ? today : key === "7d" ? addDays(today, -6) : key === "30d" ? addDays(today, -29)
    : key === "month" ? `${today.slice(0, 8)}01` : key === "3m" ? addDays(today, -89) : PLATFORM_LAUNCH;
  return { key, from: from < PLATFORM_LAUNCH ? PLATFORM_LAUNCH : from, to: today };
}
/** A custom range, ordered and clamped to the platform's lifetime. */
export function customRange(a: string, b: string, today = cairoToday()): Period {
  let [from, to] = a <= b ? [a, b] : [b, a];
  if (from < PLATFORM_LAUNCH) from = PLATFORM_LAUNCH;
  if (to > today) to = today;
  if (from > to) from = to;
  return { key: "custom", from, to };
}
export function periodLabel(p: Period) {
  return p.key === "custom" ? `${shortDay(p.from)} – ${shortDay(p.to)}` : PERIOD_LABELS[p.key];
}
const SHORT = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", timeZone: "UTC" });
export const shortDay = (day: string) => SHORT.format(toUtc(day));
