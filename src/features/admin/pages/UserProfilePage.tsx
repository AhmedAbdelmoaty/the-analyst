import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { LoadError, Loading } from "../AdminShell";
import { fetchProfile } from "../adminApi";
import { countryName, dateTime, departmentLabel, formatPhone, initial, num, relativeDateTime, relativeDay } from "../format";
import { gameTitle, playEvent, playProgress, playStatus, STATUS_LABEL } from "../gameReport";

export default function UserProfilePage() {
  const { id = "" } = useParams();
  const q = useQuery({ queryKey: ["admin", "profile", id], queryFn: () => fetchProfile(id), enabled: /^[0-9a-f-]{36}$/i.test(id) });
  const p = q.data;
  useEffect(() => { document.title = `${p?.full_name ?? "ملف المستخدم"} · لوحة التحكم`; }, [p?.full_name]);

  const back = <Link to="/admin/users" className="adm-back">→ المستخدمون</Link>;
  if (q.isLoading) return <>{back}<Loading /></>;
  if (q.error) return <>{back}<LoadError error={q.error} /></>;
  if (!p) return <>{back}<p className="adm-empty">لم يُعثر على هذا المستخدم.</p></>;

  const finished = p.games.filter((g) => g.finished > 0).length;
  const events = [
    ...p.recent.map((play) => ({ at: play.finished_at ?? play.last_event_at, text: playEvent(play) })),
    { at: p.registered_at, text: "أنشأ حسابًا على المنصة" },
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);

  return <>
    {back}
    <section className="adm-card" style={{ padding: 24, gap: 20 }}>
      <div className="adm-person">
        <div className="adm-avatar" aria-hidden="true">{initial(p.full_name)}</div>
        <div><h1>{p.full_name ?? "—"}</h1><span>{[p.department && departmentLabel(p.department, p.department_other), p.company].filter(Boolean).join(" · ") || "—"}</span></div>
        <span className={`adm-pill ${p.phone_confirmed ? "success" : "playing"}`} style={{ padding: "6px 12px" }}>{p.phone_confirmed ? "رقم الهاتف مؤكد" : "رقم الهاتف غير مؤكد"}</span>
      </div>
      <dl className="adm-facts">
        <div><dt>الهاتف</dt><dd dir="ltr" style={{ textAlign: "right" }}>{formatPhone(p.phone)}</dd></div>
        <div><dt>البريد الإلكتروني</dt><dd>{p.email ?? "—"}</dd></div>
        <div><dt>الدولة</dt><dd>{countryName(p.country)}</dd></div>
        <div><dt>تاريخ التسجيل</dt><dd>{dateTime(p.registered_at)}</dd></div>
        <div><dt>آخر نشاط</dt><dd>{relativeDateTime(p.last_seen)}</dd></div>
        <div><dt>عدد الزيارات</dt><dd>{num(p.visits)}</dd></div>
        <div><dt>ألعاب بدأها</dt><dd>{num(p.games.length)}</dd></div>
        <div><dt>ألعاب أكملها</dt><dd>{num(finished)}</dd></div>
      </dl>
    </section>

    <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h2 style={{ fontSize: 18, fontWeight: 700 }}>النشاط في الألعاب</h2>
      <div className="adm-table-wrap">
        <table className="adm-t" style={{ minWidth: 760 }}>
          <thead><tr><th scope="col" style={{ width: "26%" }}>اللعبة</th><th scope="col" style={{ width: "24%" }}>الحالة</th><th scope="col" style={{ width: "22%" }}>التقدم</th><th scope="col" style={{ width: "12%" }}>المحاولات</th><th scope="col" style={{ width: "16%" }}>آخر نشاط</th></tr></thead>
          <tbody>
            {p.games.map((g) => {
              // The best finished play speaks for the game; otherwise the latest one.
              const shown = g.best ?? g.latest;
              const status = playStatus(shown);
              return <tr key={g.game}>
                <th scope="row">{gameTitle(g.game)}</th>
                <td><span className={`adm-pill ${status}`}>{STATUS_LABEL[status]}</span></td>
                <td>{playProgress(shown)}</td><td>{num(g.plays)}</td><td className="muted">{relativeDay(g.last_at)}</td>
              </tr>;
            })}
            {!p.games.length && <tr><td colSpan={5} className="adm-empty">{STATUS_LABEL.new}: لم يبدأ هذا المستخدم أي لعبة بعد.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="adm-note">تظهر هنا الألعاب التي بدأها المستخدم فقط.</p>
    </section>

    <section className="adm-card" style={{ padding: "20px 24px" }}>
      <h2 style={{ fontSize: 18 }}>آخر الأحداث</h2>
      <ol className="adm-events">{events.map((e, i) => <li key={`${e.at}:${i}`}><span>{relativeDateTime(e.at)}</span><span>{e.text}</span></li>)}</ol>
    </section>
  </>;
}
