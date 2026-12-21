import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { LoadError, Loading, PageHead, PeriodPicker, usePeriod } from "../AdminShell";
import { fetchGames, fetchOverview, fetchUsers, type Kpis } from "../adminApi";
import { delta, num, pct, relativeDay } from "../format";
import { gameTitle } from "../gameReport";
import { DailyBars } from "../charts";

const KPIS: { key: keyof Kpis; label: string }[] = [
  { key: "new_users", label: "مستخدمون جدد" },
  { key: "visits", label: "الزيارات" },
  { key: "active_players", label: "لاعبون نشطون" },
  { key: "finished_plays", label: "جولات مكتملة" },
];

/** Square-root scale: small later stages stay visible next to the visit count. */
const funnelWidth = (value: number, of: number) => (of > 0 && value > 0 ? `${Math.max(3, Math.round(Math.sqrt(Math.min(1, value / of)) * 100))}%` : "0");

export default function OverviewPage() {
  const { period } = usePeriod();
  const overview = useQuery({ queryKey: ["admin", "overview", period.from, period.to], queryFn: () => fetchOverview(period.from, period.to) });
  const games = useQuery({ queryKey: ["admin", "games", period.from, period.to], queryFn: () => fetchGames(period.from, period.to) });
  const latest = useQuery({ queryKey: ["admin", "users", "latest"], queryFn: () => fetchUsers({}, 0, 5) });
  const o = overview.data;

  return <>
    <PageHead title="نظرة عامة" subtitle="أداء المنصة خلال الفترة المحددة، مقارنةً بالفترة السابقة."><PeriodPicker /></PageHead>
    {overview.isLoading ? <Loading /> : overview.error ? <LoadError error={overview.error} /> : o && <>
      <section aria-label="المؤشرات الرئيسية" className="adm-grid-4">
        {KPIS.map(({ key, label }) => {
          const d = delta(o.current[key], o.previous[key]);
          return <div key={key} className="adm-kpi"><span>{label}</span><strong>{num(o.current[key])}</strong>
            <small>{d ? <><span className={d.up ? "up" : "down"}>{d.text}</span> عن الفترة السابقة</> : "لا توجد بيانات للمقارنة"}</small></div>;
        })}
      </section>

      <section className="adm-grid-3">
        <div className="adm-card adm-span-2">
          <div className="adm-card-head"><h2>التسجيلات اليومية</h2><span className="adm-note">إجمالي {num(o.current.new_users)} تسجيلًا</span></div>
          <DailyBars points={o.daily.map((d) => ({ day: d.day, value: d.signups }))} label="عدد التسجيلات في كل يوم خلال الفترة المحددة" />
        </div>
        <div className="adm-card" style={{ gap: 16 }}>
          <h2>رحلة الزائر</h2>
          {[
            { label: "زاروا الموقع", value: o.current.visits, of: o.current.visits, fill: "#3A3632", note: "كل الزيارات" },
            { label: "سجّلوا حسابًا", value: o.current.new_users, of: o.current.visits, fill: "#7E6A55", note: `${pct(o.current.new_users, o.current.visits)} من الزيارات` },
            { label: "بدأوا لعبة", value: o.current.new_users_played, of: o.current.visits, fill: "#C8962E", note: `${pct(o.current.new_users_played, o.current.new_users)} من المسجلين` },
            { label: "أكملوا لعبة", value: o.current.new_users_finished, of: o.current.visits, fill: "#A61E25", note: `${pct(o.current.new_users_finished, o.current.new_users_played)} ممن بدأوا` },
          ].map((f) => <div key={f.label} className="adm-funnel">
            <div><span>{f.label}</span><b>{num(f.value)}</b></div>
            <div className="adm-track"><i style={{ width: funnelWidth(f.value, f.of), background: f.fill }} /></div>
            <span className="adm-note" style={{ fontSize: 12 }}>{f.note}</span>
          </div>)}
        </div>
      </section>
    </>}

    <section className="adm-grid-2">
      <div className="adm-card" style={{ gap: 12 }}>
        <div className="adm-card-head"><h2>الألعاب الأكثر نشاطًا</h2><Link to="/admin/games">كل الألعاب</Link></div>
        {games.isLoading ? <Loading /> : games.error ? <LoadError error={games.error} /> : (() => {
          const top = [...(games.data ?? [])].sort((a, b) => b.players - a.players).slice(0, 3);
          return top.length ? <table className="adm-t plain">
            <thead><tr><th scope="col" style={{ width: "46%" }}>اللعبة</th><th scope="col" style={{ width: "18%" }}>اللاعبون</th><th scope="col" style={{ width: "18%" }}>إكمال</th><th scope="col" style={{ width: "18%" }}>نجاح</th></tr></thead>
            <tbody>{top.map((g) => <tr key={g.game}><th scope="row">{gameTitle(g.game)}</th><td>{num(g.players)}</td><td>{pct(g.finished, g.plays)}</td><td>{pct(g.successes, g.plays)}</td></tr>)}</tbody>
          </table> : <p className="adm-empty">لا توجد جولات في هذه الفترة.</p>;
        })()}
      </div>
      <div className="adm-card" style={{ gap: 12 }}>
        <div className="adm-card-head"><h2>أحدث المسجلين</h2><Link to="/admin/users">كل المستخدمين</Link></div>
        {latest.isLoading ? <Loading /> : latest.error ? <LoadError error={latest.error} /> : latest.data?.rows.length ? <table className="adm-t plain">
          <thead><tr><th scope="col" style={{ width: "40%" }}>الاسم</th><th scope="col" style={{ width: "35%" }}>الشركة</th><th scope="col" style={{ width: "25%" }}>التسجيل</th></tr></thead>
          <tbody>{latest.data.rows.map((u) => <tr key={u.user_id}><th scope="row"><Link className="name" style={{ color: "#1F1D1B", textDecoration: "none" }} to={`/admin/users/${u.user_id}`}>{u.full_name ?? "—"}</Link></th><td>{u.company ?? "—"}</td><td className="muted" style={{ color: "#6B645D" }}>{relativeDay(u.registered_at)}</td></tr>)}</tbody>
        </table> : <p className="adm-empty">لا يوجد مستخدمون بعد.</p>}
      </div>
    </section>
  </>;
}
