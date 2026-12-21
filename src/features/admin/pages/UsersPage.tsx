import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoadError, Loading, PageHead } from "../AdminShell";
import { exportAgain, exportUsers, fetchExportStatus, fetchUsers, type ExportKind, type UserFilters } from "../adminApi";
import { countryName, departmentLabel, longDate, maskPhone, num } from "../format";
import { REGISTRATION_DEPARTMENTS } from "@/features/profile/registration";
import { addDays, cairoToday, PLATFORM_LAUNCH } from "../periods";
import { downloadUsers, EXPORT_KIND_LABEL } from "../exportFile";

const PAGE = 25;
type RegPreset = "" | "7d" | "30d" | "custom";
const ACTIVITY = { played: "لعب مرة على الأقل", never: "لم يلعب بعد" } as const;
const REG = { "7d": "آخر 7 أيام", "30d": "آخر 30 يومًا", custom: "فترة مخصصة" } as const;
const users = (n: number) => `${num(n)} ${n === 1 ? "مستخدم" : n === 2 ? "مستخدمان" : n >= 3 && n <= 10 ? "مستخدمين" : "مستخدمًا"}`;

export default function UsersPage() {
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [country, setCountry] = useState("");
  const [activity, setActivity] = useState<"" | "played" | "never">("");
  const [reg, setReg] = useState<RegPreset>("");
  const [regFrom, setRegFrom] = useState(PLATFORM_LAUNCH);
  const [regTo, setRegTo] = useState(cairoToday());
  const [page, setPage] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => { const t = window.setTimeout(() => setSearch(searchText.trim()), 300); return () => window.clearTimeout(t); }, [searchText]);
  const filters: UserFilters = useMemo(() => {
    const today = cairoToday();
    const range = reg === "7d" ? { reg_from: addDays(today, -6), reg_to: today } : reg === "30d" ? { reg_from: addDays(today, -29), reg_to: today }
      : reg === "custom" ? { reg_from: regFrom <= regTo ? regFrom : regTo, reg_to: regFrom <= regTo ? regTo : regFrom } : {};
    return { ...(search ? { search } : {}), ...(department ? { department } : {}), ...(country ? { country } : {}), ...(activity ? { activity } : {}), ...range };
  }, [search, department, country, activity, reg, regFrom, regTo]);
  useEffect(() => setPage(0), [filters]);

  const list = useQuery({ queryKey: ["admin", "users", filters, page], queryFn: () => fetchUsers(filters, page, PAGE), placeholderData: keepPreviousData });
  const all = useQuery({ queryKey: ["admin", "users", "all-count"], queryFn: () => fetchUsers({}, 0, 1) });
  const total = all.data?.total ?? 0;
  const countries = Object.entries(list.data?.countries ?? all.data?.countries ?? {}).sort((a, b) => b[1] - a[1]);

  const chips = [
    search && { label: `بحث: ${search}`, clear: () => { setSearchText(""); setSearch(""); } },
    department && { label: `القسم: ${departmentLabel(department)}`, clear: () => setDepartment("") },
    country && { label: `الدولة: ${countryName(country)}`, clear: () => setCountry("") },
    activity && { label: ACTIVITY[activity], clear: () => setActivity("") },
    reg && { label: `التسجيل: ${REG[reg]}`, clear: () => setReg("") },
  ].filter(Boolean) as { label: string; clear: () => void }[];
  const clearAll = () => { setSearchText(""); setSearch(""); setDepartment(""); setCountry(""); setActivity(""); setReg(""); };

  const rows = list.data?.rows ?? [];
  const shown = list.data?.total ?? 0;
  return <>
    <PageHead title="المستخدمون" subtitle={all.data ? `${total > 10 ? `${num(total)} مستخدمًا مسجلًا` : users(total)} · لا تشمل حسابات المسؤولين والاختبار` : undefined}>
      <button type="button" className="adm-btn" aria-expanded={exportOpen} onClick={() => setExportOpen(!exportOpen)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></svg>
        تصدير
      </button>
    </PageHead>

    {exportOpen && <ExportPanel filters={filters} filteredCount={shown} total={total} />}

    <section aria-label="البحث والتصفية" className="adm-card" style={{ padding: 16, gap: 12 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <label htmlFor="adm-q" className="adm-sr">بحث</label>
        <input id="adm-q" className="adm-field" type="search" placeholder="ابحث بالاسم أو الهاتف أو البريد أو الشركة" value={searchText} onChange={(e) => setSearchText(e.target.value)} style={{ flex: "1 1 320px" }} />
        <label htmlFor="adm-dep" className="adm-sr">القسم</label>
        <select id="adm-dep" className="adm-field" value={department} onChange={(e) => setDepartment(e.target.value)}>
          <option value="">كل الأقسام</option>{REGISTRATION_DEPARTMENTS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <label htmlFor="adm-cty" className="adm-sr">الدولة</label>
        <select id="adm-cty" className="adm-field" value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">كل الدول</option>{countries.map(([code]) => <option key={code} value={code}>{countryName(code)}</option>)}
        </select>
        <label htmlFor="adm-act" className="adm-sr">النشاط</label>
        <select id="adm-act" className="adm-field" value={activity} onChange={(e) => setActivity(e.target.value as typeof activity)}>
          <option value="">كل الحالات</option><option value="played">{ACTIVITY.played}</option><option value="never">{ACTIVITY.never}</option>
        </select>
        <label htmlFor="adm-reg" className="adm-sr">تاريخ التسجيل</label>
        <select id="adm-reg" className="adm-field" value={reg} onChange={(e) => setReg(e.target.value as RegPreset)}>
          <option value="">تاريخ التسجيل: أي وقت</option><option value="7d">{REG["7d"]}</option><option value="30d">{REG["30d"]}</option><option value="custom">فترة مخصصة…</option>
        </select>
        {reg === "custom" && <>
          <label className="adm-note" style={{ display: "flex", alignItems: "center", gap: 6 }}>من<input className="adm-field" type="date" min={PLATFORM_LAUNCH} max={cairoToday()} value={regFrom} onChange={(e) => setRegFrom(e.target.value)} /></label>
          <label className="adm-note" style={{ display: "flex", alignItems: "center", gap: 6 }}>إلى<input className="adm-field" type="date" min={PLATFORM_LAUNCH} max={cairoToday()} value={regTo} onChange={(e) => setRegTo(e.target.value)} /></label>
        </>}
      </div>
      {chips.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", fontSize: 13 }}>
        <span className="adm-note">التصفية الحالية:</span>
        {chips.map((c) => <button key={c.label} type="button" className="adm-chip" onClick={c.clear} aria-label={`إزالة ${c.label}`}>{c.label} <span aria-hidden="true">×</span></button>)}
        <button type="button" className="adm-link-btn" onClick={clearAll}>مسح الكل</button>
      </div>}
    </section>

    {list.isLoading ? <Loading /> : list.error ? <LoadError error={list.error} /> : <>
      <div className="adm-table-wrap">
        <table className="adm-t rows" style={{ minWidth: 1040 }}>
          <thead><tr>
            <th scope="col" style={{ width: "17%" }}>الاسم</th><th scope="col" style={{ width: "13%" }}>الهاتف</th><th scope="col" style={{ width: "17%" }}>البريد الإلكتروني</th><th scope="col" style={{ width: "15%" }}>الشركة</th>
            <th scope="col" style={{ width: "11%" }}>القسم</th><th scope="col" style={{ width: "7%" }}>الدولة</th><th scope="col" style={{ width: "7%" }}>الألعاب</th><th scope="col" style={{ width: "13%" }}>تاريخ التسجيل ↓</th>
          </tr></thead>
          <tbody>
            {rows.map((u) => <tr key={u.user_id} onClick={() => navigate(`/admin/users/${u.user_id}`)}>
              <th scope="row"><a className="name" href={`/admin/users/${u.user_id}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate(`/admin/users/${u.user_id}`); }}>{u.full_name ?? "—"}</a></th>
              <td dir="ltr" style={{ textAlign: "right" }}>{maskPhone(u.phone)}</td><td>{u.email ?? "—"}</td><td>{u.company ?? "—"}</td>
              <td>{u.department ? departmentLabel(u.department, u.department_other) : "—"}</td><td>{countryName(u.country)}</td><td>{u.games_played}</td>
              <td className="muted">{longDate(u.registered_at)}</td>
            </tr>)}
            {!rows.length && <tr><td colSpan={8} className="adm-empty">لا توجد نتائج مطابقة.</td></tr>}
          </tbody>
        </table>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, fontSize: 14, color: "#6B645D" }}>
        <span>{shown ? `عرض ${page * PAGE + 1}–${Math.min(shown, (page + 1) * PAGE)} من ${num(shown)} نتيجة` : "لا توجد نتائج"}</span>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="adm-btn ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>السابق</button>
          <button type="button" className="adm-btn ghost" disabled={(page + 1) * PAGE >= shown} onClick={() => setPage(page + 1)}>التالي</button>
        </div>
      </div>
    </>}
  </>;
}

function ExportPanel({ filters, filteredCount, total }: { filters: UserFilters; filteredCount: number; total: number }) {
  const client = useQueryClient();
  const status = useQuery({ queryKey: ["admin", "export-status"], queryFn: fetchExportStatus });
  const [from, setFrom] = useState(`${cairoToday().slice(0, 8)}01`);
  const [to, setTo] = useState(cairoToday());
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const run = async (key: string, kind: ExportKind, job: () => ReturnType<typeof exportUsers>) => {
    setBusy(key); setMessage(null);
    try {
      const result = await job();
      if (!result.rows.length) { setMessage("لا يوجد مستخدمون مطابقون للتصدير."); return; }
      await downloadUsers(kind, result.rows);
      setMessage(`تم تصدير ${users(result.rows.length)}.`);
      await client.invalidateQueries({ queryKey: ["admin", "export-status"] });
    } catch {
      setMessage("تعذر التصدير. حاول مرة أخرى.");
    } finally { setBusy(null); }
  };

  const s = status.data;
  const pending = s?.pending_new ?? 0;
  return <section aria-label="خيارات التصدير" className="adm-card" style={{ gap: 16 }}>
    <div className="adm-card-head"><h2 style={{ fontSize: 18, fontWeight: 800 }}>تصدير بيانات المستخدمين</h2><span className="adm-note">ملف Excel يفتح في Excel أو Google Sheets، ويتضمن تاريخ التسجيل لكل مستخدم.</span></div>
    {status.error ? <LoadError error={status.error} /> : <div className="adm-export-grid">
      <div className="adm-export primary">
        <b>المسجلون الجدد</b>
        <span>{s ? (s.last_new ? `${users(pending)} منذ آخر تصدير` : `${users(pending)} لم يُصدَّروا من قبل`) : "…"}{s?.last_new && <><br /><span style={{ color: "#6B645D" }}>{longDate(s.last_new.at)} — {s.last_new.by}</span></>}</span>
        <button type="button" className="adm-btn" disabled={!pending || !!busy} onClick={() => run("new", "new", () => exportUsers("new"))}>{busy === "new" ? "جارٍ التصدير…" : pending ? `تصدير ${users(pending)}` : "لا يوجد مسجلون جدد"}</button>
      </div>
      <div className="adm-export">
        <b>النتائج المعروضة</b>
        <span>{users(filteredCount)} حسب البحث والتصفية الحالية</span>
        <button type="button" className="adm-btn outline" disabled={!filteredCount || !!busy} onClick={() => run("filtered", "filtered", () => exportUsers("filtered", filters))}>{busy === "filtered" ? "جارٍ التصدير…" : "تصدير النتائج"}</button>
      </div>
      <div className="adm-export">
        <b>حسب تاريخ التسجيل</b>
        <div className="dates">
          <label>من<input className="adm-field" type="date" min={PLATFORM_LAUNCH} max={cairoToday()} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>إلى<input className="adm-field" type="date" min={PLATFORM_LAUNCH} max={cairoToday()} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        <button type="button" className="adm-btn outline" disabled={!from || !to || !!busy} onClick={() => run("range", "range", () => exportUsers("range", { reg_from: from <= to ? from : to, reg_to: from <= to ? to : from }))}>{busy === "range" ? "جارٍ التصدير…" : "تصدير الفترة"}</button>
      </div>
      <div className="adm-export">
        <b>جميع المستخدمين</b>
        <span>{users(total)} منذ إطلاق المنصة</span>
        <button type="button" className="adm-btn outline" disabled={!total || !!busy} onClick={() => run("all", "all", () => exportUsers("all"))}>{busy === "all" ? "جارٍ التصدير…" : "تصدير الكل"}</button>
      </div>
    </div>}
    {message && <p role="status" className="adm-note">{message}</p>}
    {!!s?.history.length && <details className="adm-history">
      <summary>سجل التصدير ({s.history.length})</summary>
      <ul>{s.history.map((h) => <li key={h.id}>
        <span>{longDate(h.at)}</span><span>{EXPORT_KIND_LABEL[h.kind]} · {num(h.rows)}</span><span>{h.by}</span>
        <button type="button" className="adm-link-btn" style={{ fontSize: 14 }} disabled={!!busy} onClick={() => run(h.id, h.kind, () => exportAgain(h.id))}>{busy === h.id ? "جارٍ التنزيل…" : "تنزيل مرة أخرى"}</button>
      </li>)}</ul>
    </details>}
  </section>;
}
