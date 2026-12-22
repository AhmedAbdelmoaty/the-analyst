import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Clock, HandCoins, RotateCcw, Star, X } from "lucide-react";
import { SAYES_ART } from "./assets";
import { sfx } from "./audio";
import { SAYES_NAME, type Ending } from "./content";
import type { State } from "./engine";
import { GameButton } from "./GameButton";
import { SCORE_MAX, scoreRun, type WinTier } from "./score";
import "./result.css";

const TIERS: Record<WinTier, { stamp: string; title: string; art: string; says: string; help: string }> = {
  solo: { stamp: "من غير أي مساعدة", title: "المحلل الاستراتيجي", art: SAYES_ART.smart, says: "ولا خدت مني سر ولا احتجتلي! ده إنت اللي تعلّمني يا باشا.", help: "حلّيتها لوحدك" },
  late: { stamp: "بمساعدة في آخر لحظة", title: "محلل شاطر… والسايس لحقه", art: SAYES_ART.money, says: "حلّيتها يا باشا، بس فاكر مين اللي ظبّطك قبل ما تبعت؟", help: "اشتريت السر قبل الإرسال" },
  early: { stamp: "السايس شريك في الحل", title: "شريك السايس", art: SAYES_ART.smart, says: "شغل عالي! الـ 50 جنيه دي أحسن استثمار عملته النهارده.", help: "اشتريت السر من الأول" },
  rescued: { stamp: "اتلحقت على الآخر", title: "لحقتك الصفارة", art: SAYES_ART.whistle, says: "لولا الصفارة كنت بعتّها غلط! اسمع مني من أول مرة بقى.", help: "السر من الأول وتنبيه قبل الإرسال" },
};
const LOSSES = {
  lossGuess: { says: "اتهمت الناس من غير ما تتأكد إن فيه مشكلة أصلًا؟", lesson: "قبل ما تدوّر على السبب، اتأكد إن المشكلة نفسها حقيقية." },
  lossData: { says: "بصّيت على اللي قدامك، ونسيت تسأل عن اللي مش قدامك!", lesson: "قبل ما تقارن رقمين، اسأل: مين اللي جاوب، ومين اللي ما جاوبش؟" },
  timeout: { says: "الوقت خلص وإنت لسه بتفكر يا باشا!", lesson: "حدّد السؤال اللي محتاج إجابته الأول، وبعدها دوّر على رقمه." },
};

function useCountUp(target: number, delay: number) {
  const still = useReducedMotion();
  const [value, setValue] = useState(still ? target : 0);
  useEffect(() => {
    if (still) { setValue(target); return; }
    let frame = 0; const begin = performance.now() + delay;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - begin) / 1100));
      setValue(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, delay, still]);
  return value;
}

export function ResultCard({ state, secondsLeft, ending, onReplay, children }: { state: State; secondsLeft: number; ending: Ending; onReplay?: () => void; children: ReactNode }) {
  const score = scoreRun(state, secondsLeft);
  const still = useReducedMotion();
  const total = useCountUp(score.total, 700);
  const tier = score.tier ? TIERS[score.tier] : null;
  const loss = LOSSES[state.timedOut ? "timeout" : state.outcome === "lossGuess" ? "lossGuess" : "lossData"];
  useEffect(() => {
    const timers = Array.from({ length: score.stars }, (_, i) => window.setTimeout(() => sfx.star(), 450 + i * 320));
    return () => timers.forEach(clearTimeout);
  }, [score.stars]);
  const time = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;
  return <div className={`g-stage center g-result-stage ${score.won ? "is-won" : "is-lost"}`}>
    {score.won && !still && <div className="g-result-confetti" aria-hidden>{Array.from({ length: score.stars * 10 }, (_, i) => <i key={i} style={{ "--x": `${(i * 37) % 100}%`, "--d": `${(i % 9) * .16}s`, "--r": `${(i * 53) % 360}deg`, "--c": ["#f6c64e", "#A61E25", "#3fae72", "#fffdf6"][i % 4] } as CSSProperties} />)}</div>}
    <motion.section className="g-result" initial={{ opacity: 0, y: 60, scale: .94 }} animate={score.won || still ? { opacity: 1, y: 0, scale: 1 } : { opacity: 1, y: 0, scale: 1, x: [0, -9, 8, -5, 3, 0] }} transition={{ type: "spring", stiffness: 210, damping: 20, x: { duration: .5, delay: .3 } }}>
      <div className="g-result-stars" role="img" aria-label={`${score.stars} من 3 نجوم`}>{[0, 1, 2].map(i => <motion.span key={i} className={i < score.stars ? "is-on" : ""} initial={still ? false : { scale: 0, rotate: -70 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 13, delay: .4 + i * .32 }}><Star /></motion.span>)}</div>
      <motion.span className="g-result-stamp" initial={still ? false : { scale: 2.4, opacity: 0, rotate: -14 }} animate={{ scale: 1, opacity: 1, rotate: -3 }} transition={{ delay: .3 + score.stars * .32, type: "spring", stiffness: 260, damping: 15 }}>{tier?.stamp ?? ending.stamp}</motion.span>
      <h2>{tier?.title ?? ending.title}</h2>
      {score.won && <p className="g-result-score"><b>{total}</b><span>من {SCORE_MAX}</span></p>}
      <div className="g-result-sayes"><img src={tier?.art ?? SAYES_ART.smug} alt="" /><p><b>{SAYES_NAME}</b>{tier ? tier.says : loss.says}</p></div>
      {tier ? <ul className="g-result-rows">
        <li className="is-good"><Check /><span>التوصية</span><b>صح</b></li>
        <li className={score.tier === "solo" ? "is-good" : "is-help"}><HandCoins /><span>المساعدة</span><b>{tier.help}</b></li>
        <li><Clock /><span>السرعة</span><b>فاضل <bdi>{time}</bdi> · <bdi dir="ltr">+{score.speed}</bdi> نقط</b></li>
      </ul> : <p className="g-result-lesson"><X aria-hidden /><span><b>خد بالك المرة الجاية</b>{loss.lesson}</span></p>}
      <div className="g-result-buttons">{onReplay && <GameButton className="primary big" onClick={() => { sfx.tap(); onReplay(); }}><RotateCcw />العب من الأول</GameButton>}{children}</div>
    </motion.section>
  </div>;
}
