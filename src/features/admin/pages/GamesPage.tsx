import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LoadError, Loading, PageHead, PeriodPicker, usePeriod } from "../AdminShell";
import { fetchGames, type GameSummary } from "../adminApi";
import { num, pct } from "../format";
import { ADMIN_GAMES } from "../gameReport";
import { periodLabel } from "../periods";

type Step = { label: string; players: number };
/** Start, then each reported step: how many players reached it. */
export function gameSteps(g: GameSummary): Step[] {
  return [{ label: "البداية", players: g.players }, ...g.steps.map((s) => ({ label: s.label ?? `المرحلة ${s.step}`, players: s.players }))];
}
/** The largest drop between two consecutive steps, written as one sentence. */
export function stepInsight(steps: Step[]) {
  let worst: { from: Step; to: Step; lost: number } | null = null;
  for (let i = 1; i < steps.length; i++) {
    const lost = steps[i - 1].players - steps[i].players;
    if (lost > 0 && (!worst || lost > worst.lost)) worst = { from: steps[i - 1], to: steps[i], lost };
  }
  return worst ? `أكبر نسبة توقف بين «${worst.from.label}» و«${worst.to.label}» (${num(worst.lost)} ${worst.lost === 1 ? "لاعب" : worst.lost === 2 ? "لاعبان" : worst.lost <= 10 ? "لاعبين" : "لاعبًا"}).` : "لا يوجد توقف ملحوظ بين المراحل في هذه الفترة.";
}

export default function GamesPage() {
  const { period } = usePeriod();
  const q = useQuery({ queryKey: ["admin", "games", period.from, period.to], queryFn: () => fetchGames(period.from, period.to) });
  const byId = new Map((q.data ?? []).map((g) => [g.game, g]));
  // Most-played first; the first card is selected until the admin picks another.
  const open = ADMIN_GAMES.filter((g) => !g.locked).sort((a, b) => (byId.get(b.id)?.players ?? 0) - (byId.get(a.id)?.players ?? 0));
  const locked = ADMIN_GAMES.filter((g) => g.locked);
  const [picked, setSelected] = useState("");
  const selected = picked || open[0]?.id || "";
  const empty = (game: string): GameSummary => ({ game, players: 0, plays: 0, finished: 0, successes: 0, steps: [], endings: {} });
  const current = byId.get(selected) ?? empty(selected);
  const steps = gameSteps(current);
  const top = Math.max(1, steps[0]?.players ?? 1);

  return <>
    <PageHead title="الألعاب" subtitle={`الألعاب المتاحة للاعبين حاليًا · ${periodLabel(period)}`}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16 }}>
        <div className="adm-legend">
          <span><i style={{ background: "#1F7A4D" }} />ناجحة</span><span><i style={{ background: "#E0A458" }} />غير ناجحة</span><span><i style={{ background: "#D6CFC7" }} />لم تكتمل</span>
        </div>
        <PeriodPicker />
      </div>
    </PageHead>
    {q.isLoading ? <Loading /> : q.error ? <LoadError error={q.error} /> : <>
      <section className="adm-grid-3">
        {open.map(({ id, title }) => {
          const g = byId.get(id) ?? empty(id);
          const fails = g.finished - g.successes;
          return <button key={id} type="button" aria-pressed={id === selected} className={`adm-game${id === selected ? " on" : ""}`} onClick={() => setSelected(id)}>
            <b>{title}</b>
            <dl>
              <div><dt>اللاعبون</dt><dd>{num(g.players)}</dd></div>
              <div><dt>الجولات</dt><dd>{num(g.plays)}</dd></div>
              <div><dt>نسبة الإكمال</dt><dd className="sm">{pct(g.finished, g.plays)}</dd></div>
              <div><dt>نسبة النجاح</dt><dd className="sm">{pct(g.successes, g.plays)}</dd></div>
            </dl>
            <span className="adm-split" aria-hidden="true">
              <span style={{ width: g.plays ? `${(g.successes / g.plays) * 100}%` : 0, background: "#1F7A4D" }} />
              <span style={{ width: g.plays ? `${(fails / g.plays) * 100}%` : 0, background: "#E0A458" }} />
            </span>
          </button>;
        })}
      </section>

      <section className="adm-card" style={{ padding: "22px 24px", gap: 18 }}>
        <div className="adm-card-head"><h2 style={{ fontSize: 19, fontWeight: 800 }}>{ADMIN_GAMES.find((g) => g.id === selected)?.title}: أين يتوقف اللاعبون؟</h2><span className="adm-note">عدد اللاعبين الذين وصلوا إلى كل مرحلة</span></div>
        {current.players ? <>
          <div className="adm-steps">
            {steps.map((s, i) => <div key={`${s.label}:${i}`} className="adm-step">
              <span>{s.label}</span>
              <span className="bar"><i style={{ width: `${Math.round((s.players / top) * 100)}%` }} /></span>
              <span style={{ fontVariantNumeric: "tabular-nums", color: "#3A3632" }}>{num(s.players)} {s.players === 1 ? "لاعب" : s.players === 2 ? "لاعبان" : s.players <= 10 ? "لاعبين" : "لاعبًا"}</span>
            </div>)}
          </div>
          <p className="adm-insight">{stepInsight(steps)}</p>
        </> : <p className="adm-empty">لم يلعب أحد هذه اللعبة في الفترة المحددة.</p>}
      </section>

      {locked.length > 0 && <details className="adm-details">
        <summary>ألعاب غير متاحة للاعبين بعد ({locked.length})</summary>
        <p>{locked.map((g) => g.title).join(" · ")} — {locked.some((g) => byId.get(g.id)?.plays) ? `جولات الفترة: ${locked.map((g) => `${g.title} ${num(byId.get(g.id)?.plays ?? 0)}`).join("، ")}.` : "لا توجد جولات لها في هذه الفترة."}</p>
      </details>}
    </>}
  </>;
}
