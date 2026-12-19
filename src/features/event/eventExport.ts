export type EventExportHist = {
  challenge_started_at: string;
  rank: number;
  full_name: string;
  phone: string | null;
  email: string | null;
  company_name: string | null;
  department: string | null;
  duration_seconds: number | null;
  finished_at: string | null;
};

export type EventExportRow = {
  rank: number | null;
  full_name: string;
  phone: string | null;
  email: string | null;
  company_name: string | null;
  department: string | null;
  lead_status: string | null;
  correct: boolean;
  duration_seconds: number | null;
  finished_at: string | null;
  challenge_started_at: string;
  /** Account creation (registration) time. */
  joined_at?: string | null;
  /** When the player pressed Start inside that round; absent before SQL 0024 is applied. */
  began_at?: string | null;
};

const DANGEROUS_FORMULA_PREFIX = /^(?:\s*[=+\-@]|[\t\r])/;

/**
 * Neutralizes spreadsheet formula-injection payloads (`=`, `+`, `-`, `@`, `\t`, `\r`,
 * including after leading whitespace) while preserving numbers, booleans, and safe strings.
 */
export function sanitizeExcelCell(value: string | number | boolean | null | undefined): string | number | boolean {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") return value;
  return DANGEROUS_FORMULA_PREFIX.test(value) ? `'${value}` : value;
}

export const formatEventRound = (s?: string) =>
  s ? new Date(s).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" }) : "—";

export const formatEventInterest = (s?: string | null) =>
  s === "individual"
    ? "لنفسه (Register for the Diploma)"
    : s === "organization"
      ? "للمنظمة (Book a Demo Meeting)"
      : s === "high_intent"
        ? "مهتم"
        : "—";

const DEP: Record<string, string> = { ld_training: "L&D", human_resources: "HR People", other: "Others" };

export const formatEventDepartment = (s?: string | null) => (s ? DEP[s] ?? s : "—");

export const formatEventDuration = (s: number | null) =>
  s == null ? "—" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export async function buildEventExportBuffer(rows: EventExportRow[], hist: EventExportHist[]): Promise<ArrayBuffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("HR Cafe", { views: [{ rightToLeft: true }] });
  ws.columns = [
    ["الجولة", 20],
    ["الترتيب", 10],
    ["الاسم", 28],
    ["رقم الموبايل", 18],
    ["البريد الإلكتروني", 32],
    ["الشركة", 24],
    ["القسم", 18],
    ["الاهتمام", 34],
    ["الحل صح؟", 10],
    ["وقت اللعب", 12],
    ["تاريخ التسجيل", 20],
  ].map(([header, width]) => ({ header: header as string, width: width as number }));
  ws.getRow(1).font = { bold: true };
  for (const r of rows) {
    const row = ws.addRow(
      [
        formatEventRound(r.challenge_started_at),
        r.rank ?? "-",
        r.full_name,
        r.phone ?? "",
        r.email ?? "",
        r.company_name ?? "",
        formatEventDepartment(r.department),
        formatEventInterest(r.lead_status),
        r.correct ? "نعم" : "لا",
        formatEventDuration(r.duration_seconds),
        formatEventRound(r.joined_at ?? undefined),
      ].map(sanitizeExcelCell),
    );
    if (["individual", "organization", "high_intent"].includes(r.lead_status ?? "")) {
      row.eachCell((c) => {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFC6EFCE" } };
        c.font = { color: { argb: "FF006100" }, bold: true };
      });
    }
  }

  const hs = wb.addWorksheet("ترتيب الجولات", { views: [{ rightToLeft: true }] });
  hs.columns = [
    ["الجولة", 20],
    ["الترتيب", 10],
    ["الاسم", 28],
    ["رقم الموبايل", 18],
    ["البريد الإلكتروني", 32],
    ["الشركة", 24],
    ["القسم", 18],
    ["وقت اللعب", 12],
  ].map(([header, width]) => ({ header: header as string, width: width as number }));
  hs.getRow(1).font = { bold: true };
  for (const r of hist) {
    hs.addRow(
      [
        formatEventRound(r.challenge_started_at),
        r.rank,
        r.full_name,
        r.phone ?? "",
        r.email ?? "",
        r.company_name ?? "",
        formatEventDepartment(r.department),
        formatEventDuration(r.duration_seconds),
      ].map(sanitizeExcelCell),
    );
  }

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}
