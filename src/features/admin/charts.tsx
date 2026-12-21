import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { num } from "./format";
import { shortDay } from "./periods";

type Point = { day: string; value: number };
type Bucket = { day: string; end: string; value: number };

/** Long periods are shown per week so bars stay readable; each bucket keeps its last day for the tooltip. */
export function bucket(points: Point[]): Bucket[] {
  if (points.length <= 62) return points.map((p) => ({ ...p, end: p.day }));
  const out: Bucket[] = [];
  for (let i = 0; i < points.length; i += 7) {
    const week = points.slice(i, i + 7);
    out.push({ day: week[0].day, end: week[week.length - 1].day, value: week.reduce((t, p) => t + p.value, 0) });
  }
  return out;
}

const when = (b: { day: string; end: string }) => (b.day === b.end ? shortDay(b.day) : `${shortDay(b.day)} – ${shortDay(b.end)}`);
/** Every day up to two weeks; beyond that about eight evenly spaced dates. */
const tickGap = (n: number) => (n <= 14 ? 0 : Math.ceil(n / 8) - 1);
const AXIS = { fontSize: 12, fill: "#6B645D" };

type Row = { name: string; value: number; color: string };
function Tip({ title, rows }: { title: string; rows: Row[] }) {
  return <div className="adm-tip" dir="rtl">
    <b>{title}</b>
    {rows.map((r) => <span key={r.name}><i style={{ background: r.color }} />{r.name}<strong>{num(r.value)}</strong></span>)}
  </div>;
}

export function DailyBars({ points, label, name }: { points: Point[]; label: string; name: string }) {
  const data = bucket(points);
  return <div className="adm-chart" dir="ltr" role="img" aria-label={label}>
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -12 }}>
        <CartesianGrid vertical={false} stroke="#EFEAE4" />
        <XAxis dataKey="day" tickFormatter={shortDay} interval={tickGap(data.length)} tick={AXIS} tickLine={false} axisLine={{ stroke: "#E7E1DA" }} />
        <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} width={40} />
        <Tooltip cursor={{ fill: "#F3ECE6" }} isAnimationActive={false}
          content={({ active, payload }) => active && payload?.length ? <Tip title={when(payload[0].payload as Bucket)} rows={[{ name, value: Number(payload[0].value), color: "#A61E25" }]} /> : null} />
        <Bar dataKey="value" fill="#A61E25" radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  </div>;
}

export function TwoLines({ a, b, label, names }: { a: Point[]; b: Point[]; label: string; names: [string, string] }) {
  const da = bucket(a), db = bucket(b);
  const data = da.map((p, i) => ({ day: p.day, end: p.end, a: p.value, b: db[i]?.value ?? 0 }));
  return <div className="adm-chart" dir="ltr" role="img" aria-label={label}>
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid vertical={false} stroke="#EFEAE4" />
        <XAxis dataKey="day" tickFormatter={shortDay} interval={tickGap(data.length)} tick={AXIS} tickLine={false} axisLine={{ stroke: "#E7E1DA" }} />
        <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} width={40} />
        <Tooltip cursor={{ stroke: "#D6CFC7" }} isAnimationActive={false}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0].payload as (typeof data)[number];
            return <Tip title={when(p)} rows={[{ name: names[0], value: p.a, color: "#3A3632" }, { name: names[1], value: p.b, color: "#A61E25" }]} />;
          }} />
        <Line dataKey="a" stroke="#3A3632" strokeWidth={2.5} dot={data.length <= 14} activeDot={{ r: 5 }} isAnimationActive={false} />
        <Line dataKey="b" stroke="#A61E25" strokeWidth={2.5} dot={data.length <= 14} activeDot={{ r: 5 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  </div>;
}

/** Saturday first, as in the approved design; Postgres dow is 0 = Sunday. */
const DAYS: [number, string][] = [[6, "السبت"], [0, "الأحد"], [1, "الاثنين"], [2, "الثلاثاء"], [3, "الأربعاء"], [4, "الخميس"], [5, "الجمعة"]];
const HOURS = ["12ص", "2ص", "4ص", "6ص", "8ص", "10ص", "12م", "2م", "4م", "6م", "8م", "10م"];
const SLOT = ["12 و2 صباحًا", "2 و4 صباحًا", "4 و6 صباحًا", "6 و8 صباحًا", "8 و10 صباحًا", "10 و12 ظهرًا", "12 و2 ظهرًا", "2 و4 عصرًا", "4 و6 مساءً", "6 و8 مساءً", "8 و10 مساءً", "10 و12 مساءً"];

const visits = (n: number) => (n === 0 ? "لا زيارات" : n === 1 ? "زيارة واحدة" : n === 2 ? "زيارتان" : n <= 10 ? `${num(n)} زيارات` : `${num(n)} زيارة`);

export function heatGrid(hours: { dow: number; hour: number; visits: number }[]) {
  const grid = new Map<string, number>();
  for (const h of hours) grid.set(`${h.dow}:${Math.floor(h.hour / 2)}`, (grid.get(`${h.dow}:${Math.floor(h.hour / 2)}`) ?? 0) + h.visits);
  let best: { dow: number; slot: number; n: number } | null = null;
  for (const [key, n] of grid) { const [dow, slot] = key.split(":").map(Number); if (!best || n > best.n) best = { dow, slot, n }; }
  return { grid, max: Math.max(1, ...grid.values()), best };
}

export function Heatmap({ hours }: { hours: { dow: number; hour: number; visits: number }[] }) {
  const { grid, max, best } = heatGrid(hours);
  return <>
    <div className="adm-heat" role="table" aria-label="عدد الزيارات حسب اليوم والساعة بتوقيت القاهرة">
      <span role="presentation" />
      {HOURS.map((h) => <span key={h} role="columnheader">{h}</span>)}
      {DAYS.map(([dow, name]) => <div key={dow} role="row" style={{ display: "contents" }}>
        <span className="day" role="rowheader">{name}</span>
        {HOURS.map((h, slot) => {
          const n = grid.get(`${dow}:${slot}`) ?? 0;
          const alpha = n ? Math.max(0.08, n / max) : 0.04;
          return <span key={h} role="cell" tabIndex={0} className={`cell${slot >= 9 ? " end" : slot <= 2 ? " start" : ""}`} data-tip={`${name}، بين ${SLOT[slot]}\n${visits(n)} (مجموع أيام ${name} في الفترة)`} aria-label={`${name} بين ${SLOT[slot]}: ${visits(n)}`} style={{ background: `rgba(166,30,37,${alpha.toFixed(2)})` }} />;
        })}
      </div>)}
    </div>
    <p className="adm-note">{best && best.n > 0 ? `الأكثر زيارة: ${DAYS.find(([d]) => d === best.dow)?.[1]} بين ${SLOT[best.slot]} (بتوقيت القاهرة).` : "لا توجد زيارات في هذه الفترة."}</p>
  </>;
}
