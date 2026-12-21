import { downloadXlsx, type Sheet } from "@/lib/analytics/export";
import type { ExportKind, ExportRow } from "./adminApi";
import { countryName, departmentLabel } from "./format";
import { cairoToday } from "./periods";

export const EXPORT_KIND_LABEL: Record<ExportKind, string> = {
  new: "المسجلون الجدد", filtered: "النتائج المعروضة", range: "حسب تاريخ التسجيل", all: "جميع المستخدمين",
};
const FILE_KIND: Record<ExportKind, string> = { new: "new", filtered: "filtered", range: "range", all: "all" };

export function usersSheet(rows: ExportRow[]): Sheet {
  return {
    name: "المستخدمون",
    columns: [
      { key: "name", header: "الاسم" }, { key: "phone", header: "الهاتف", text: true }, { key: "email", header: "البريد الإلكتروني" },
      { key: "company", header: "الشركة" }, { key: "department", header: "القسم" }, { key: "country", header: "الدولة" },
      { key: "games", header: "عدد الألعاب" }, { key: "registered", header: "تاريخ التسجيل", date: true },
    ],
    rows: rows.map((r) => ({
      name: r.full_name ?? "", phone: r.phone ?? "", email: r.email ?? "", company: r.company ?? "",
      department: r.department ? departmentLabel(r.department, r.department_other) : "", country: countryName(r.country),
      games: r.games_played ?? 0, registered: r.registered_at,
    })),
  };
}

export function downloadUsers(kind: ExportKind, rows: ExportRow[], stamp = cairoToday()) {
  return downloadXlsx([usersSheet(rows)], `the-analyst-users-${FILE_KIND[kind]}-${stamp}.xlsx`);
}
