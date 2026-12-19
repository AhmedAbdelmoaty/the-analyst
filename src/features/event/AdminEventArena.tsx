import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, RefreshCw, Trophy } from "lucide-react";
import { adminExport, adminHistory, usePublicState } from "./eventApi";
import {
  buildEventExportBuffer,
  formatEventDepartment as dep,
  formatEventDuration as dur,
  formatEventInterest as interest,
  formatEventRound as round,
  type EventExportHist as Hist,
  type EventExportRow as Row,
} from "./eventExport";
import AdminGate from "./AdminGate";
import "./event.css";

type View = "round" | "today" | "all";
/** Calendar day in Cairo, so "registered today" matches the event day. */
const cairoDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });

function Dashboard() {
  const { state } = usePublicState(5000);
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState("");
  const [hist, setHist] = useState<Hist[]>([]);
  const [view, setView] = useState<View>("round");
  const load = useCallback(async () => {
    const [{ data, error }, h] = await Promise.all([adminExport(), adminHistory()]);
    if (error) setMsg("تعذر تحميل البيانات."); else setRows((data as Row[]) ?? []);
    if (!h.error) setHist((h.data as Hist[]) ?? []);
  }, []);
  useEffect(() => { void load(); const t = window.setInterval(load, 10000); return () => window.clearInterval(t); }, [load]);
  // "Played this round" = started inside the current round (began_at once SQL 0024 is applied).
  const inRound = (r: Row) => Boolean(state?.started_at) && r.challenge_started_at === state?.started_at && (r.began_at === undefined || r.began_at !== null);
  const today = cairoDay(new Date().toISOString());
  const regToday = (r: Row) => Boolean(r.joined_at) && cairoDay(r.joined_at as string) === today;
  const shown = view === "round" ? rows.filter(inRound) : view === "today" ? rows.filter(regToday) : rows;
  const exportXlsx = async () => {
    const buf = await buildEventExportBuffer(shown, hist);
    const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `hr-cafe-${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg(`تم تصدير ${shown.length} صف`);
  };
  return <main className="imp-light p-4 sm:p-8" dir="rtl">
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-black lb-red">داشبورد The HR Café</h1>
        <div className="flex flex-wrap gap-2"><Link to="/event/arena" className="lb-btn lb-ghost"><Trophy className="h-5 w-5" />الليدربورد</Link><button className="lb-btn lb-ghost" onClick={() => void load()}><RefreshCw className="h-5 w-5" />تحديث</button><button className="lb-btn lb-primary" onClick={exportXlsx}><Download className="h-5 w-5" />تصدير Excel</button></div></header>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["بداية الجولة", state?.started_at ? new Date(state.started_at).toLocaleTimeString("ar-EG") : "لم تبدأ"], ["لعبوا الجولة دي", rows.filter(inRound).length], ["حلّوا صح في الجولة", rows.filter(r => inRound(r) && r.correct).length], ["سجّلوا النهارده", rows.filter(regToday).length]].map(([k, v]) => <div key={k as string} className="lb-card p-4"><p className="text-sm opacity-70">{k}</p><p className="text-2xl font-black lb-red">{v}</p></div>)}
      </section>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="عرض">
        {([["round", "لعبوا الجولة الحالية"], ["today", "سجّلوا النهارده"], ["all", "كل المسجلين"]] as const).map(([k, label]) => <button key={k} type="button" aria-pressed={view === k} className={`lb-btn ${view === k ? "lb-primary" : "lb-ghost"}`} onClick={() => setView(k)}>{label}</button>)}
        <span className="text-sm opacity-70">مهتمين في العرض ده: {shown.filter(r => r.lead_status && r.lead_status !== "none").length} — التصدير بيطلع نفس العرض</span>
      </div>
      {msg && <p className="text-center font-bold lb-red">{msg}</p>}
      <div className="lb-card overflow-x-auto"><table className="w-full min-w-[1150px] text-right text-sm">
        <thead><tr className="border-b">{["الجولة", "#", "الاسم", "الموبايل", "الإيميل", "الشركة", "القسم", "الاهتمام", "صح؟", "الوقت", "التسجيل"].map(h => <th key={h} className="p-3 font-black">{h}</th>)}</tr></thead>
        <tbody>{shown.length === 0 ? <tr><td colSpan={11} className="p-6 text-center opacity-60">مفيش حد في العرض ده</td></tr> : shown.map((r, i) => <tr key={i} className="border-b last:border-0">
          <td className="p-3 whitespace-nowrap text-xs">{round(r.challenge_started_at)}</td><td className="p-3 font-black lb-red">{r.rank ?? "—"}</td><td className="p-3 font-bold">{r.full_name}</td><td className="p-3" dir="ltr">{r.phone}</td><td className="p-3" dir="ltr">{r.email || "—"}</td><td className="p-3">{r.company_name || "—"}</td><td className="p-3">{dep(r.department)}</td><td className="p-3">{interest(r.lead_status)}</td><td className="p-3">{r.correct ? "✅" : "—"}</td><td className="p-3 tabular-nums">{dur(r.duration_seconds)}</td><td className="p-3 whitespace-nowrap text-xs">{round(r.joined_at ?? undefined)}</td></tr>)}</tbody>
      </table></div>
      <section className="space-y-3"><h2 className="text-2xl font-black lb-red">ترتيب كل الجولات (محفوظ حتى بعد الـReset)</h2>
        {hist.length === 0 ? <p className="lb-card p-4 text-center opacity-60">لسه مفيش جولات فيها حد خلّص صح</p> :
          [...new Set(hist.map(h => h.challenge_started_at))].map(k => <div key={k} className="lb-card overflow-x-auto"><p className="border-b p-3 font-black">جولة {round(k)}</p><table className="w-full min-w-[700px] text-right text-sm"><tbody>
            {hist.filter(h => h.challenge_started_at === k).map(h => <tr key={h.rank} className="border-b last:border-0"><td className="p-3 font-black lb-red">{h.rank}</td><td className="p-3 font-bold">{h.full_name}</td><td className="p-3" dir="ltr">{h.phone}</td><td className="p-3" dir="ltr">{h.email || "—"}</td><td className="p-3">{h.company_name || "—"}</td><td className="p-3">{dep(h.department)}</td><td className="p-3 tabular-nums">{dur(h.duration_seconds)}</td></tr>)}
          </tbody></table></div>)}
      </section>
    </div>
  </main>;
}

export default function AdminEventArena() { return <AdminGate><Dashboard /></AdminGate>; }
