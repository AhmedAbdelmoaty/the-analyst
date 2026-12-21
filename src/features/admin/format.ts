import { COUNTRIES } from "@/lib/phoneAuth";
import { departmentLabel } from "@/features/profile/registration";
import { cairoToday, shortDay } from "./periods";

export { departmentLabel };
const NUM = new Intl.NumberFormat("en-US");
export const num = (n: number | null | undefined) => NUM.format(n ?? 0);
export const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—");

/** Change against the previous period: arrow, percent, and colour (null when not comparable). */
export function delta(current: number, previous: number): { text: string; up: boolean } | null {
  if (!previous) return null;
  const change = Math.round(((current - previous) / previous) * 100);
  return { text: `${change >= 0 ? "▲" : "▼"} ${Math.abs(change)}%`, up: change >= 0 };
}

const REGION = (() => { try { return new Intl.DisplayNames(["ar"], { type: "region" }); } catch { return null; } })();
export function countryName(code: string | null | undefined) {
  if (!code || code === "unknown" || code === "ambiguous") return "غير محددة";
  return COUNTRIES.find((c) => c.code === code)?.name ?? REGION?.of(code) ?? code;
}

/** "+20 100 *** 4821": enough to recognise a number in a list without exposing it. */
export function maskPhone(phone: string | null | undefined) {
  if (!phone) return "—";
  const dial = COUNTRIES.map((c) => c.dial).sort((a, b) => b.length - a.length).find((d) => phone.startsWith(`+${d}`));
  const rest = dial ? phone.slice(dial.length + 1) : phone.replace(/^\+/, "");
  return `+${dial ?? ""} ${rest.slice(0, 3)} *** ${rest.slice(-4)}`.replace("+ ", "+");
}
export function formatPhone(phone: string | null | undefined) {
  if (!phone) return "—";
  const dial = COUNTRIES.map((c) => c.dial).sort((a, b) => b.length - a.length).find((d) => phone.startsWith(`+${d}`));
  if (!dial) return phone;
  const rest = phone.slice(dial.length + 1);
  return `+${dial} ${rest.slice(0, 3)} ${rest.slice(3, 6)} ${rest.slice(6)}`.trim();
}

const CAIRO_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });
const LONG = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Cairo" });
const TIME = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" });
const dayOf = (iso: string) => CAIRO_DAY.format(new Date(iso));
/** "21 ديسمبر 2026" */
export const longDate = (iso: string | null | undefined) => (iso ? LONG.format(new Date(iso)) : "—");
/** "21 ديسمبر 2026، 10:42 ص" */
export const dateTime = (iso: string | null | undefined) => (iso ? `${LONG.format(new Date(iso))}، ${TIME.format(new Date(iso))}` : "—");
/** "اليوم" / "أمس" / "19 ديسمبر" */
export function relativeDay(iso: string | null | undefined) {
  if (!iso) return "—";
  const today = cairoToday(), day = dayOf(iso);
  if (day === today) return "اليوم";
  const y = new Date(`${today}T00:00:00Z`); y.setUTCDate(y.getUTCDate() - 1);
  if (day === y.toISOString().slice(0, 10)) return "أمس";
  return shortDay(day);
}
/** "اليوم، 12:05 م" */
export const relativeDateTime = (iso: string | null | undefined) => (iso ? `${relativeDay(iso)}، ${TIME.format(new Date(iso))}` : "—");
export const initial = (name: string | null | undefined) => (name?.trim()?.[0] ?? "؟");
