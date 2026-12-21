import { shortDay } from "./periods";

type Point = { day: string; value: number };

/** Long periods are shown per week so bars stay readable. */
export function bucket(points: Point[]): Point[] {
  if (points.length <= 62) return points;
  const out: Point[] = [];
  for (let i = 0; i < points.length; i += 7) {
    const week = points.slice(i, i + 7);
    out.push({ day: week[0].day, value: week.reduce((t, p) => t + p.value, 0) });
  }
  return out;
}

function Axis({ days }: { days: string[] }) {
  if (!days.length) return null;
  const mid = days[Math.floor((days.length - 1) / 2)];
  return <div className="adm-axis" dir="ltr" aria-hidden="true"><span>{shortDay(days[0])}</span>{days.length > 2 && <span>{shortDay(mid)}</span>}<span>{shortDay(days[days.length - 1])}</span></div>;
}

export function DailyBars({ points, label }: { points: Point[]; label: string }) {
  const data = bucket(points);
  const max = Math.max(1, ...data.map((p) => p.value));
  const slot = 600 / Math.max(1, data.length);
  const width = Math.max(2, Math.min(28, slot * 0.7));
  return <div className="adm-bars">
    <svg viewBox="0 0 600 200" role="img" aria-label={label} style={{ width: "100%", height: 220 }} preserveAspectRatio="none">
      <line x1="0" y1="180" x2="600" y2="180" stroke="#E7E1DA" />
      <line x1="0" y1="120" x2="600" y2="120" stroke="#F1ECE6" />
      <line x1="0" y1="60" x2="600" y2="60" stroke="#F1ECE6" />
      {data.map((p, i) => {
        const h = (p.value / max) * 160;
        return <rect key={p.day} x={i * slot + (slot - width) / 2} y={180 - h} width={width} height={h} rx="3" fill={i === data.length - 1 ? "#A61E25" : "#D9A2A5"}><title>{`${shortDay(p.day)}: ${p.value}`}</title></rect>;
      })}
    </svg>
    <Axis days={data.map((p) => p.day)} />
  </div>;
}

export function TwoLines({ a, b, label }: { a: Point[]; b: Point[]; label: string }) {
  const da = bucket(a), db = bucket(b);
  const max = Math.max(1, ...da.map((p) => p.value), ...db.map((p) => p.value));
  const line = (pts: Point[]) => pts.map((p, i) => `${(pts.length > 1 ? (i * 600) / (pts.length - 1) : 300).toFixed(1)},${(160 - (p.value / max) * 140).toFixed(1)}`).join(" ");
  return <div className="adm-bars">
    <svg viewBox="0 0 600 180" role="img" aria-label={label} style={{ width: "100%", height: 220 }} preserveAspectRatio="none">
      <line x1="0" y1="160" x2="600" y2="160" stroke="#E7E1DA" />
      <line x1="0" y1="100" x2="600" y2="100" stroke="#F1ECE6" />
      <line x1="0" y1="40" x2="600" y2="40" stroke="#F1ECE6" />
      <polyline points={line(da)} fill="none" stroke="#3A3632" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <polyline points={line(db)} fill="none" stroke="#A61E25" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
    <Axis days={da.map((p) => p.day)} />
  </div>;
}

/** Saturday first, as in the approved design; Postgres dow is 0 = Sunday. */
const DAYS: [number, string][] = [[6, "السبت"], [0, "الأحد"], [1, "الاثنين"], [2, "الثلاثاء"], [3, "الأربعاء"], [4, "الخميس"], [5, "الجمعة"]];
const HOURS = ["12ص", "2ص", "4ص", "6ص", "8ص", "10ص", "12م", "2م", "4م", "6م", "8م", "10م"];
const SLOT = ["12 و2 صباحًا", "2 و4 صباحًا", "4 و6 صباحًا", "6 و8 صباحًا", "8 و10 صباحًا", "10 و12 ظهرًا", "12 و2 ظهرًا", "2 و4 عصرًا", "4 و6 مساءً", "6 و8 مساءً", "8 و10 مساءً", "10 و12 مساءً"];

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
          return <span key={h} role="cell" className="cell" title={`${name} ${h}: ${n}`} style={{ background: `rgba(166,30,37,${alpha.toFixed(2)})` }}><span className="adm-sr">{n}</span></span>;
        })}
      </div>)}
    </div>
    <p className="adm-note">{best && best.n > 0 ? `الأكثر زيارة: ${DAYS.find(([d]) => d === best.dow)?.[1]} بين ${SLOT[best.slot]} (بتوقيت القاهرة).` : "لا توجد زيارات في هذه الفترة."}</p>
  </>;
}
