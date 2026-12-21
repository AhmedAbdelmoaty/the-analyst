import { useQuery } from "@tanstack/react-query";
import { LoadError, Loading, PageHead, PeriodPicker, usePeriod } from "../AdminShell";
import { fetchOverview } from "../adminApi";
import { delta, num, pct } from "../format";
import { Heatmap, TwoLines } from "../charts";
import { channelLabel, deviceLabel, fetchTraffic, labelled, sourceLabel, trafficCountry, type TrafficRow } from "../traffic";

export default function VisitsPage() {
  const { period } = usePeriod();
  const q = useQuery({ queryKey: ["admin", "overview", period.from, period.to], queryFn: () => fetchOverview(period.from, period.to) });
  const t = useQuery({ queryKey: ["admin", "traffic", period.from, period.to], queryFn: () => fetchTraffic(period.from, period.to), staleTime: 10 * 60 * 1000, retry: 1 });
  const o = q.data;
  const change = o ? delta(o.current.visits, o.previous.visits) : null;
  return <>
    <PageHead title="الزيارات"><PeriodPicker /></PageHead>
    {q.isLoading ? <Loading /> : q.error ? <LoadError error={q.error} /> : o && <>
      <section className="adm-grid-4">
        <div className="adm-kpi"><span>الزيارات</span><strong>{num(o.current.visits)}</strong><small>{change ? <span className={change.up ? "up" : "down"}>{change.text}</span> : "لا توجد بيانات للمقارنة"}</small></div>
        <div className="adm-kpi"><span>زيارات بحساب مسجل</span><strong>{num(o.current.visits_signed_in)}</strong><small>{pct(o.current.visits_signed_in, o.current.visits)} من الزيارات</small></div>
        <div className="adm-kpi"><span>مستخدمون عادوا للزيارة</span><strong>{num(o.returning_users)}</strong><small>زاروا في أكثر من يوم</small></div>
        <div className="adm-kpi"><span>نسبة التسجيل</span><strong>{o.current.visits ? `${((o.current.new_users / o.current.visits) * 100).toFixed(1)}%` : "—"}</strong><small>من الزوار أنشأوا حسابًا</small></div>
      </section>
      <section className="adm-card">
        <div className="adm-card-head"><h2>الزيارات والتسجيلات يوميًا</h2>
          <div className="adm-legend"><span><i className="line" style={{ background: "#3A3632" }} />الزيارات</span><span><i className="line" style={{ background: "#A61E25" }} />التسجيلات</span></div>
        </div>
        <TwoLines a={o.daily.map((d) => ({ day: d.day, value: d.visits }))} b={o.daily.map((d) => ({ day: d.day, value: d.signups }))} label="منحنى الزيارات والتسجيلات اليومية" />
      </section>
      <section className="adm-grid-3">
        <div className="adm-card adm-span-2" style={{ gap: 12 }}><h2>أوقات الزيارة</h2><Heatmap hours={o.hours} /></div>
        {t.data ? <Shares title="مصادر الزيارات" rows={labelled(t.data.channels, channelLabel)} total={t.data.total} />
          : <div className="adm-card adm-dashed" style={{ gap: 10 }}>
            <h2>مصادر الزيارات</h2>
            {t.isLoading ? <Loading /> : t.error ? <p className="adm-note">تعذر تحميل مصادر الزيارات.</p> : <>
              <p style={{ fontSize: 14, color: "#6B645D", lineHeight: 1.8 }}>من أين يأتي الزوار، ونوع الجهاز المستخدم.</p>
              <span style={{ marginTop: "auto", fontSize: 13, fontWeight: 700, color: "#7A5A1E" }}>قريبًا</span>
            </>}
          </div>}
      </section>
      {t.data && <section className="adm-grid-3">
        <Shares title="أهم المواقع المُحيلة" rows={labelled(t.data.sources, sourceLabel)} total={t.data.total} />
        <Shares title="الأجهزة" rows={labelled(t.data.devices, deviceLabel)} total={t.data.total} />
        <Shares title="الدول" rows={labelled(t.data.countries, trafficCountry)} total={t.data.total} />
      </section>}
    </>}
  </>;
}

function Shares({ title, rows, total }: { title: string; rows: TrafficRow[]; total: number }) {
  const top = Math.max(1, rows[0]?.sessions ?? 1);
  return <div className="adm-card" style={{ gap: 14 }}>
    <h2>{title}</h2>
    {rows.length ? <div className="adm-bars">
      {rows.map((r) => <div key={r.name} className="adm-funnel">
        <div><span>{r.name}</span><b>{pct(r.sessions, total)}</b></div>
        <div className="adm-track"><i style={{ width: `${Math.max(2, Math.round((r.sessions / top) * 100))}%`, background: "#A61E25" }} /></div>
      </div>)}
    </div> : <p className="adm-empty">لا توجد بيانات في هذه الفترة.</p>}
  </div>;
}
