import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { customRange, periodLabel, periodRange, PERIOD_LABELS, PLATFORM_LAUNCH, cairoToday, type Period, type PeriodKey } from "./periods";
import { initial } from "./format";
import { rememberAdminReturn } from "./returnPath";
import mark from "@/assets/brand/the-analyst-mark.png";
import "./admin.css";

const NAV = [
  { to: "/admin", label: "نظرة عامة", end: true },
  { to: "/admin/users", label: "المستخدمون" },
  { to: "/admin/games", label: "الألعاب" },
  { to: "/admin/videos", label: "الفيديوهات" },
  { to: "/admin/visits", label: "الزيارات" },
  { to: "/admin/feedback", label: "آراء اللاعبين" },
];

/** The chosen period is shared by every page and kept for the browser tab. */
const PeriodContext = createContext<{ period: Period; setPeriod: (p: Period) => void } | null>(null);
export const usePeriod = () => {
  const value = useContext(PeriodContext);
  if (!value) throw new Error("usePeriod outside AdminShell");
  return value;
};
const PERIOD_KEY = "ta-admin-period";
function initialPeriod(): Period {
  try {
    const saved = JSON.parse(sessionStorage.getItem(PERIOD_KEY) ?? "null") as Period | null;
    if (saved?.key === "custom") return customRange(saved.from, saved.to);
    if (saved?.key && saved.key in PERIOD_LABELS) return periodRange(saved.key as Exclude<PeriodKey, "custom">);
  } catch { /* storage unavailable */ }
  return periodRange("30d");
}

/** Admin pages: signed-in admins only. The server checks the role again on every request. */
export default function AdminShell() {
  const { user, profile, isAdmin, loading, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [period, setPeriodState] = useState<Period>(initialPeriod);
  const setPeriod = (p: Period) => { setPeriodState(p); try { sessionStorage.setItem(PERIOD_KEY, JSON.stringify(p)); } catch { /* ignore */ } };

  if (loading) return <div className="adm" aria-busy="true"><main className="adm-main"><p className="adm-note">جارٍ التحميل…</p></main></div>;
  if (!user) { rememberAdminReturn(location.pathname); return <Navigate to="/login" replace />; }
  if (!isAdmin) return <Navigate to="/app" replace />;
  const name = profile?.first_name || profile?.display_name || "المسؤول";

  return <PeriodContext.Provider value={{ period, setPeriod }}>
    <div className="adm">
      <aside className="adm-nav">
        <div className="adm-brand"><img className="adm-logo" src={mark} alt="" /><div><b>The Analyst</b><small>لوحة التحكم</small></div></div>
        <Link className="adm-home" to="/app"><ArrowRight aria-hidden="true" />العودة إلى المنصة</Link>
        <nav aria-label="أقسام لوحة التحكم" className="adm-links">
          {NAV.map((item) => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => (isActive ? "active" : "")}>{item.label}</NavLink>)}
        </nav>
        <div className="adm-foot">
          <button type="button" onClick={async () => { await signOut(); navigate("/", { replace: true }); }}>تسجيل الخروج</button>
          <div className="adm-me"><div className="adm-avatar" aria-hidden="true">{initial(name)}</div><div><b>{name}</b><small>مسؤول</small></div></div>
        </div>
      </aside>
      <main className="adm-main" id="admin-main"><Outlet /></main>
    </div>
  </PeriodContext.Provider>;
}

export function PageHead({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children?: ReactNode }) {
  useEffect(() => { document.title = `${title} · لوحة التحكم`; }, [title]);
  return <header className="adm-head"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{children}</header>;
}

const PRESETS: Exclude<PeriodKey, "custom">[] = ["today", "7d", "30d", "month", "3m", "all"];
export function PeriodPicker() {
  const { period, setPeriod } = usePeriod();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(period.from);
  const [to, setTo] = useState(period.to);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const today = cairoToday();
  return <div className="adm-period" ref={box}>
    <button type="button" className="adm-btn ghost" aria-expanded={open} aria-haspopup="menu" onClick={() => { setOpen(!open); setFrom(period.from); setTo(period.to); }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B645D" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
      <span>{periodLabel(period)}</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6B645D" strokeWidth="2" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
    </button>
    {open && <div className="adm-menu" role="menu">
      {PRESETS.map((key) => <button key={key} type="button" role="menuitemradio" aria-checked={period.key === key} className={period.key === key ? "on" : ""} onClick={() => { setPeriod(periodRange(key)); setOpen(false); }}>{PERIOD_LABELS[key]}</button>)}
      <div className="adm-custom">
        <label>من<input className="adm-field" type="date" min={PLATFORM_LAUNCH} max={today} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>إلى<input className="adm-field" type="date" min={PLATFORM_LAUNCH} max={today} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <button type="button" className="adm-btn" disabled={!from || !to} onClick={() => { setPeriod(customRange(from, to)); setOpen(false); }}>تطبيق الفترة</button>
      </div>
    </div>}
  </div>;
}

export function Loading() { return <p className="adm-note" aria-busy="true">جارٍ التحميل…</p>; }
export function LoadError({ error }: { error: unknown }) {
  const code = (error as { code?: string } | null)?.code;
  const text = code === "42501" ? "لا يملك هذا الحساب صلاحية عرض هذه البيانات."
    : code === "PGRST202" || code === "42883" ? "لم تُفعَّل بيانات لوحة التحكم على الخادم بعد."
      : "تعذر تحميل البيانات. حاول مرة أخرى.";
  return <p role="alert" className="adm-insight">{text}</p>;
}
