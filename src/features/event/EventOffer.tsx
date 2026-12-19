import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GameOptions, SettingsButton } from "../training-evaluation/GameOptions";
import { clearRun } from "../training-evaluation/persistence";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import impLogo from "@/assets/offer/imp-logo.png.asset.json";
import analystLogo from "@/assets/offer/the-analyst-logo.png.asset.json";
import excel from "@/assets/offer/excel.jpg.asset.json";
import powerbi from "@/assets/offer/powerbi.jpg.asset.json";
import sql from "@/assets/offer/sql.jpg.asset.json";
import automate from "@/assets/offer/power-automate.jpg.asset.json";
import { Arrow, Brain, Gamepad, PadOutline, Person, Team } from "./OfferArt";
import "./offer.css";

/** Lead interest stored on the player's profile; read by the admin Excel export. */
export type LeadInterest = "individual" | "organization";

const Logos = () => <div className="o-logos"><img src={impLogo.url} alt="IMP — Institute of Management Professionals" /><i /><img className="ta" src={analystLogo.url} alt="The Analyst" /></div>;
const rise = (d: number) => ({ initial: { y: 18, opacity: 0 }, animate: { y: 0, opacity: 1 }, transition: { delay: d, duration: .45 } });

export default function EventOffer() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [optionsOpen, setOptionsOpen] = useState(false);
  // Back from the offer returns to the games list, not to a fresh game intro left behind in history.
  useEffect(() => {
    window.history.pushState({ ...(window.history.state ?? {}), offerBackGuard: true }, "", window.location.href);
    const back = () => navigate("/app", { replace: true });
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [navigate]);
  const choose = async (kind: LeadInterest) => {
    if (!user) return navigate("/login");
    setBusy(true); setErr("");
    const { data, error } = await supabase.from("profiles").update({ lead_status: kind, lead_at: new Date().toISOString() }).eq("user_id", user.id).select("user_id");
    setBusy(false);
    if (error || !data?.length) setErr("حصلت مشكلة، جرّب تاني."); else setDone(true);
  };
  return <main className="offer" dir="ltr">
    <SettingsButton className="te-offer-settings" onClick={() => setOptionsOpen(true)} />
    <GameOptions open={optionsOpen} onResume={() => setOptionsOpen(false)} onHome={() => navigate("/app", { replace: true })} onRestart={() => { if (user) clearRun(user.id); navigate("/games/training-evaluation"); }} />
    <AnimatePresence mode="wait">
      {done ? <motion.section key="done" className="offer-sheet o-done" initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }}>
        <Logos />
        <motion.div className="big" initial={{ scale: .6, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 180, damping: 12 }}><Gamepad check /></motion.div>
        <motion.h1 {...rise(.2)}>We received <b>your request</b></motion.h1>
        <motion.div className="soon" {...rise(.35)}>&amp; we will contact you soon</motion.div>
        <Link to="/app" className="o-back"><Arrow /> Back to games <small dir="rtl">العودة للألعاب</small></Link>
        <svg className="o-swoosh" viewBox="0 0 300 12" aria-hidden><path d="M5 10Q150-4 295 10" fill="none" stroke="#A61E25" strokeWidth="4" strokeLinecap="round" /></svg>
      </motion.section>
      : <motion.section key="offer" className="offer-sheet" exit={{ opacity: 0, y: -20 }}>
        <Logos />
        <motion.div className="o-badge" {...rise(.05)}><Gamepad className="o-pad" /><div className="pill"><span>You’ve Played<br />the Game.</span></div></motion.div>
        {/* Names below follow the company landing page word for word: imanagementpro.com/en/our_courses/data-analysis-diploma/ */}
        <motion.h2 className="o-h1 o-h1-name" {...rise(.12)}><small>Now Join IMP’s</small><b>AI-Driven Data Analytics &amp; Business Intelligence Diploma</b></motion.h2>
        {/* The two choices come first, so every player sees them without scrolling. */}
        <motion.div className="o-ctas" {...rise(.2)}>
          <button className="o-cta solid" disabled={busy} onClick={() => choose("individual")}><Person /><span><small>For Yourself</small>Register for the Diploma</span><Arrow /></button>
          <button className="o-cta ghost" disabled={busy} onClick={() => choose("organization")}><Team /><span><small>For Your Organization</small>Book a Demo Meeting</span><Arrow /></button>
        </motion.div>
        {err && <p className="o-err" dir="rtl">{err}</p>}
        <p className="o-with">Master Data Analysis with Excel &amp; Power BI, <b>Enhanced by AI Assistant &amp; Automation.</b></p>
        <motion.div className="o-card" {...rise(.28)}>
          <div className="o-tools"><img src={excel.url} alt="Microsoft Excel" /><img src={powerbi.url} alt="Power BI" /><img src={sql.url} alt="SQL" /><img src={automate.url} alt="Microsoft Power Automate" /></div>
          <span className="o-sep" /><div><div className="o-ct">Data Analytics &amp; Business Intelligence With AI</div><div className="o-cs">Microsoft Excel • Power BI • SQL • Microsoft Power Automate • ChatGPT • Claude AI</div></div>
        </motion.div>
        <div className="o-plus"><hr /><span>+</span><hr /></div>
        <motion.div className="o-card" {...rise(.36)}>
          <Brain className="h-12 w-12 shrink-0 text-[#A61E25]" /><span className="o-sep" /><div className="o-ct">Analytical Thinking in the AI Era</div>
        </motion.div>
        <div className="o-plus"><hr /><span>+</span><hr /></div>
        <motion.div className="o-card o-gifts" {...rise(.44)}>
          <PadOutline className="h-11 w-14 shrink-0 text-[#A61E25]" /><span className="o-sep" /><div><div className="o-ct">4 Additional Learning Gifts at No Extra Cost</div><div className="o-cs">Introduction to Analytical Thinking in the AI Era • SQL for Data Analysis • Power Automate for Data Analysis • Game-Based Learning</div></div>
        </motion.div>
        <p className="o-facts">70 Hours Core Diploma • 35 Hours Additional Courses • Certificate of Completion</p>
      </motion.section>}
    </AnimatePresence>
  </main>;
}
