import { FeedbackButton } from "@/features/feedback/GameFeedback";
import { PostGameRating } from "@/features/feedback/PostGameRating";
import { ArrowLeft, ArrowRight, Clock3, Heart, House, Pause, Play, RotateCcw, SlidersHorizontal, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useReducer, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import analystMark from "@/assets/brand/the-analyst-mark.png";
import { CASES, TUTORIAL, type Pattern } from "./data/cases";
import { BRIEFING, CASE_LINES, CHOICES, ENDING_COPY, GLITCH_TAUNTS, MEETING_LINE, REACTION_LINES, RELATION_LABELS, TUTORIAL_LINES, WARMUP_CHARTS, WARMUP_GLITCH, WARMUP_HINT } from "./data/dialogue";
import { ScatterPlot } from "./components/ScatterPlot";
import { EndingSequence } from "./components/EndingSequence";
import { currentCase, initialState, reducer, ROUND_SECONDS, totalScore, type Action, type Ending, type GameState } from "./engine/gameState";
import { createRunSeed } from "./engine/datasets";
import { hasLegacyProgress, loadMeta, loadState, saveMeta, saveState, type Meta } from "./engine/persistence";
import { patternFor, pearson } from "./engine/correlation";
import { gameAudio, type AudioBus, type SoundKind } from "./engine/sound";
import { nextCountdownTick } from "./engine/audioManifest";
import { useGamePlatformExit } from "@/lib/useGamePlatformExit";
import { usePlayTracker } from "@/lib/analytics/usePlayTracker";

function seededOrder<T>(items: readonly T[], seed: number): T[] {
  const out = [...items]; let x = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  for (let i = out.length - 1; i > 0; i--) { x = (x * 16807) % 2147483647; const j = x % (i + 1); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}
const patternChoices: { id: Pattern; symbol: string; label: string; detail: string }[] = [
  { id: "up", symbol: "↗", label: "علاقة طردية", detail: "بيزيدوا مع بعض" },
  { id: "down", symbol: "↘", label: "علاقة عكسية", detail: "واحد يزيد والتاني يقل" },
  { id: "none", symbol: "•••", label: "مفيش اتجاه واضح", detail: "النقط متبعثرة" },
];

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button className="btd-icon-button" type="button" aria-label={label} title={label} onClick={onClick}>{children}</button>;
}

function GameHeader({ state, time, paused, muted, audioVolumes, onPause, onExit, onMute, onVolumeChange, onRestart }: { state: GameState; time?: number; paused: boolean; muted: boolean; audioVolumes: Record<AudioBus, number>; onPause: () => void; onExit: () => void; onMute: () => void; onVolumeChange: (bus: AudioBus, value: number) => void; onRestart: () => void }) {
  const [audioOpen, setAudioOpen] = useState(false);
  const inChallenge = state.phase === "puzzle" || state.phase === "reveal";
  const timed = inChallenge && !state.practiceAfterCapture;
  return (
    <header className="btd-hud" aria-label="حالة اللعبة">
      <div className="btd-hud-lives" aria-label={`${state.hearts} من 3 قلوب`}>
        {[0, 1, 2].map((i) => <Heart key={i} aria-hidden="true" className={i < state.hearts ? "is-alive" : "is-broken"} fill="currentColor" />)}
      </div>
        {inChallenge && <div className="btd-hud-case">التحدي <b dir="ltr">{state.caseIndex + 1} / 4</b></div>}
      {timed && <div className={`btd-hud-clock ${time !== undefined && time <= 5 ? "is-urgent" : ""}`} aria-live="polite">
        <Clock3 aria-hidden="true" /><b dir="ltr">{time ?? "20"}</b><span>ثانية</span>
      </div>}
      <img className="btd-brand-mark" src={analystMark} alt="The Analyst" />
      <div className="btd-hud-tools">
        <IconButton label="العودة إلى الألعاب" onClick={onExit}><House /></IconButton>
        {!paused && <IconButton label="إيقاف مؤقت" onClick={onPause}><Pause /></IconButton>}
        <IconButton label="إعدادات اللعبة" onClick={() => setAudioOpen((open) => !open)}><SlidersHorizontal /></IconButton>
        <FeedbackButton className="btd-icon-button" onOpen={paused ? undefined : onPause} />
        {audioOpen && <div className="btd-sound-panel" aria-label="إعدادات اللعبة">
          <button type="button" className="btd-settings-action" onClick={onMute}>{muted ? <VolumeX /> : <Volume2 />}{muted ? "تشغيل الصوت" : "كتم الصوت"}</button>
          {(["music", "sfx", "ambience"] as const).map((bus) => <label key={bus}>{bus === "music" ? "الموسيقى" : bus === "sfx" ? "المؤثرات" : "أجواء العربية"}<input type="range" name={bus} min="0" max="1" step="0.05" value={audioVolumes[bus]} aria-label={bus === "music" ? "مستوى الموسيقى" : bus === "sfx" ? "مستوى المؤثرات" : "مستوى أجواء العربية"} onChange={(event) => onVolumeChange(bus, Number(event.currentTarget.value))} /></label>)}
          <button type="button" className="btd-settings-action" onClick={onRestart}><RotateCcw /> ابدأ من جديد</button>
        </div>}
      </div>
    </header>
  );
}

type ActorName = "leila" | "glitch" | "dotty";
type ActorPose = "talk" | "worried" | "happy" | "idle" | "enter" | "stumble" | "celebrate" | "taunt";

const ACTOR_POSES: Record<ActorName, Record<ActorPose, string>> = {
  leila: { talk: "talk", worried: "worried", happy: "happy", idle: "talk", enter: "enter", stumble: "worried", celebrate: "happy", taunt: "worried" },
  glitch: { talk: "taunt", worried: "stumble", happy: "stumble", idle: "idle", enter: "enter", stumble: "stumble", celebrate: "taunt", taunt: "taunt" },
  dotty: { talk: "idle", worried: "stumble", happy: "celebrate", idle: "idle", enter: "enter", stumble: "stumble", celebrate: "celebrate", taunt: "enter" },
};

function actorPoseFor(name: ActorName, mood: string, briefingStep?: number): ActorPose {
  if (briefingStep !== undefined) {
    if (briefingStep === -1) return name === "glitch" ? "enter" : name === "leila" ? "talk" : "idle";
    if (name === "leila") return briefingStep === 3 || briefingStep === 4 ? "talk" : "worried";
    if (name === "glitch") return briefingStep === 1 ? "enter" : briefingStep === 2 ? "taunt" : "idle";
    return briefingStep === 2 ? "enter" : briefingStep === 4 ? "talk" : "idle";
  }
  if (name === "leila") return mood.startsWith("ending") || mood === "win" ? "happy" : mood === "urgent" || mood === "wrong" || mood === "timeout" ? "worried" : "talk";
  if (name === "dotty") return mood === "win" || mood === "ending-win" || mood === "ending-saved" ? "celebrate" : mood === "wrong" || mood === "timeout" || mood === "ending-glitch" ? "stumble" : mood === "urgent" ? "enter" : "idle";
  return mood === "win" || mood === "ending-win" || mood === "ending-saved" ? "stumble" : mood === "wrong" || mood === "ending-glitch" ? "taunt" : mood === "timeout" || mood === "urgent" ? "enter" : "idle";
}

function Actor({ name, state, pose, className = "" }: { name: ActorName; state: string; pose: ActorPose; className?: string }) {
  const labels = { leila: "ليلى صاحبة عربية الآيس كريم", glitch: "جليتش الشرير البنفسجي", dotty: "دوتّي صاحبة الجسم الوردي" };
  const image = state.startsWith("ending") ? `/assets/behind-dots/${name}-v5.png` : `/assets/behind-dots/v6/${name}_${ACTOR_POSES[name][pose]}.png`;
  return <div className={`btd-actor btd-actor-${name} ${className} ${state ? `act-${state}` : ""}`} data-pose={pose} aria-hidden="true"><img src={image} alt={labels[name]} draggable="false" /></div>;
}

function MarketStage({ mood = "calm", className = "", speaker, briefingStep }: { mood?: string; className?: string; speaker?: ActorName; briefingStep?: number }) {
  return (
    <div className={`btd-market-stage mood-${mood} ${className}`} data-speaker={speaker} data-step={briefingStep} aria-hidden="true">
      <div className="btd-market-sky" />
      <img className="btd-market-art" src="/assets/behind-dots/market-v5.png" alt="" draggable="false" />
      <div className="btd-market-clouds" />
      <div className="btd-market-awning" />
      <div className="btd-market-customers" />
      <div className="btd-market-glow" />
      <Actor name="glitch" state={briefingStep === undefined ? mood : "story"} pose={actorPoseFor("glitch", mood, briefingStep)} />
      <Actor name="dotty" state={briefingStep === undefined ? mood : "story"} pose={actorPoseFor("dotty", mood, briefingStep)} />
      <Actor name="leila" state={briefingStep === undefined ? mood : "story"} pose={actorPoseFor("leila", mood, briefingStep)} />
      <div className="btd-counter-front" />
      <div className="btd-confetti" />
    </div>
  );
}

function useCountdown(active: boolean, paused: boolean, seconds: number, onTick: () => void, onTimeout: () => void) {
  const tick = useRef(onTick);
  const timeout = useRef(onTimeout);
  tick.current = onTick;
  timeout.current = onTimeout;
  useEffect(() => {
    if (!active || paused) return;
    const id = window.setInterval(() => tick.current(), 1000);
    return () => window.clearInterval(id);
  }, [active, paused]);
  useEffect(() => { if (active && !paused && seconds === 0) timeout.current(); }, [active, paused, seconds]);
  return active ? seconds : undefined;
}

function HeartsBadge({ count }: { count: number }) {
  return <span className="btd-hearts-inline" aria-label={`${count} قلوب متبقية`}>{[0, 1, 2].map((i) => <Heart key={i} aria-hidden="true" fill="currentColor" className={i < count ? "is-alive" : "is-broken"} />)}</span>;
}

function ChaseLane({ seconds, paused, running, hearts, taunt }: { seconds: number; paused: boolean; running: boolean; hearts: number; taunt: string }) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setFrame((current) => (current + 1) % 4), 180);
    return () => window.clearInterval(id);
  }, [paused]);
  // While the clock runs, Glitch heads for the next second's spot (the 1s CSS transition lands him there as it ticks),
  // so he touches Dotty exactly when the time runs out instead of still being a step behind.
  const elapsed = ROUND_SECONDS - seconds + (running && !paused ? 1 : 0);
  // Every lost heart lets Glitch start the next page a step closer, so mistakes stay visible in the chase.
  const head = Math.min(2, Math.max(0, 3 - hearts)) * 0.12;
  const progress = Math.min(1, head + (1 - head) * Math.max(0, elapsed / ROUND_SECONDS));
  const frameName = String(frame + 1).padStart(2, "0");
  return <div className={`btd-chase-lane ${seconds <= 5 ? "is-urgent" : ""} ${paused ? "is-paused" : ""}`} aria-label={`جليتش يقترب من دوتّي، باقي ${seconds} ثانية`} style={{ "--chase-progress": progress } as CSSProperties}>
    <div className="btd-chase-track"><span /></div>
    <div className="btd-chase-glitch" style={{ left: `calc(3% + (73% - var(--glitch-w) + 18px) * ${progress})` }} aria-hidden="true"><img src={`/assets/behind-dots/v6/glitch_run_${frameName}.png`} alt="" /></div>
    <div className="btd-chase-dotty" aria-hidden="true"><img src={`/assets/behind-dots/v6/dotty_run_${frameName}.png`} alt="" /></div>
    <span className="btd-chase-callout">{seconds <= 5 ? "جليتش قرب!" : taunt || "دوتّي بتجري!"}</span>
  </div>;
}

function ReactionCinema({ kind, practiceCapture, onSkip }: { kind: "win" | "wrong" | "timeout"; practiceCapture: boolean; onSkip: () => void }) {
  const glitchPose = kind === "win" ? "stumble" : kind === "wrong" ? "taunt" : "enter";
  const dottyPose = kind === "win" ? "celebrate" : "stumble";
  return <div className={`btd-reaction-cinema cinema-${kind} ${practiceCapture ? "cinema-final-loss" : ""}`} aria-live="assertive">
    <div className="btd-cinema-speed" aria-hidden="true" />
    <div className="btd-cinema-prop" aria-hidden="true">🍦</div>
    <div className="btd-cinema-glitch" aria-hidden="true"><img src={`/assets/behind-dots/v6/glitch_${glitchPose}.png`} alt="" /></div>
    <div className="btd-cinema-dotty" aria-hidden="true"><img src={`/assets/behind-dots/v6/dotty_${dottyPose}.png`} alt="" /></div>
    {(kind === "timeout" || practiceCapture) && <div className="btd-cinema-net" aria-hidden="true" />}
    <div className="btd-cinema-stamp">{practiceCapture ? "جليتش لحق دوتّي!" : kind === "win" ? "صح جدًا!" : kind === "wrong" ? "جليتش قرب!" : "خلص الوقت!"}</div>
    <div className="btd-cinema-impact">{practiceCapture ? "القلوب خلصت! 💔" : kind === "win" ? "+20 نقطة ✦" : kind === "timeout" ? "لقطتها! 💥" : "قلب اتكسر ♡"}</div>
    <button type="button" className="btd-cinema-skip" onClick={onSkip}>كمّل ←</button>
  </div>;
}

export function BehindTheDotsGame({ userId }: { userId: string }) {
  const [loaded, setLoaded] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [state, rawDispatch] = useReducer(reducer, initialState);
  const [meta, setMeta] = useState<Meta>({ tutorialDone: false, bestScore: 0, muted: false, musicVolume: 0.8, sfxVolume: 0.85, ambienceVolume: 0.18 });
  const [legacyNotice, setLegacyNotice] = useState(false);
  const [spokenChars, setSpokenChars] = useState(0);
  const [tutorialPlacementError, setTutorialPlacementError] = useState(false);
  const [tutorialMisses, setTutorialMisses] = useState(0);
  const [readyStage, setReadyStage] = useState<"trace" | "warmup" | "go">("trace");
  const [warmupSolved, setWarmupSolved] = useState<Pattern[]>([]);
  const [warmupMiss, setWarmupMiss] = useState<{ chart: Pattern; guess: Pattern } | null>(null);
  const [readyCase, setReadyCase] = useState<number | null>(null);
  const [reactionVisible, setReactionVisible] = useState(false);
  const [settledTime, setSettledTime] = useState(ROUND_SECONDS);
  const timeRef = useRef<number | undefined>(ROUND_SECONDS);
  const stateRef = useRef(state);
  const revealAudioKey = useRef<string | null>(null);
  const delayedAudio = useRef<number[]>([]);
  const dispatchRef = useRef<(action: Action) => void>(() => undefined);
  const phase = state.phase;
  const caseIndex = state.caseIndex;
  const runSeed = state.runSeed;
  const isReveal = phase === "reveal";
  const revealResult = state.results[currentCase(state).id];
  const revealPoints = revealResult?.points;
  const revealTimedOut = revealResult?.timedOut;
  stateRef.current = state;

  const clearDelayedAudio = useCallback(() => {
    for (const timer of delayedAudio.current) window.clearTimeout(timer);
    delayedAudio.current = [];
  }, []);
  const playAfter = useCallback((kind: SoundKind, delay: number) => {
    const timer = window.setTimeout(() => {
      delayedAudio.current = delayedAudio.current.filter((pending) => pending !== timer);
      gameAudio.play(kind);
    }, delay);
    delayedAudio.current.push(timer);
  }, []);
  const handleAudioClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    gameAudio.unlock();
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    const audioKind = button.dataset.audioKind;
    if (audioKind === "none") return;
    if (audioKind) { gameAudio.play(audioKind as SoundKind); return; }
    if (button.matches(".btd-pattern-button, .btd-recommend-option")) {
      gameAudio.play("answerSelect");
      return;
    }
    gameAudio.play("button");
  };

  useEffect(() => {
    const storage = window.localStorage;
    setLegacyNotice(hasLegacyProgress(storage, userId));
    rawDispatch({ type: "__hydrate", s: loadState(storage, userId) });
    setMeta(loadMeta(storage, userId));
    setLoaded(true);
  }, [userId]);

  useEffect(() => { if (loaded) saveState(window.localStorage, userId, state); }, [state, loaded, userId]);
  useEffect(() => { setTutorialPlacementError(false); setTutorialMisses(0); }, [state.phase, state.tutorialStep]);
  useEffect(() => { if (state.phase === "tutorialReady") { setReadyStage("trace"); setWarmupSolved([]); setWarmupMiss(null); } }, [state.phase]);
  useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden) return;
      clearDelayedAudio();
      rawDispatch({ type: "pause" });
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [clearDelayedAudio]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior }); }, [state.phase, state.caseIndex]);
  useEffect(() => {
    if (state.phase === "briefing") setSpokenChars(0);
  }, [state.phase, state.briefingStep]);
  useEffect(() => {
    if (state.phase !== "briefing" || state.paused) return;
    const length = Array.from(BRIEFING[state.briefingStep]!.text).length;
    const id = window.setInterval(() => setSpokenChars((count) => {
      if (count >= length) { window.clearInterval(id); return count; }
      return count + 1;
    }), 24);
    return () => window.clearInterval(id);
  }, [state.phase, state.briefingStep, state.paused]);
  useEffect(() => {
    if (state.phase !== "puzzle" || state.paused) { if (state.phase !== "puzzle") setReadyCase(null); return; }
    setReadyCase(null);
    const id = window.setTimeout(() => setReadyCase(state.caseIndex), 700);
    return () => window.clearTimeout(id);
  }, [state.phase, state.caseIndex, state.paused]);
  useEffect(() => {
    if (!isReveal || !reactionVisible || state.paused) return;
    const id = window.setTimeout(() => {
      if (stateRef.current.hearts === 0) dispatchRef.current({ type: "attach" });
      else setReactionVisible(false);
    }, revealResult?.timedOut ? 2900 : 2450);
    return () => window.clearTimeout(id);
  }, [isReveal, caseIndex, revealResult?.timedOut, reactionVisible, state.paused]);
  useEffect(() => {
    if (!isReveal) { revealAudioKey.current = null; return; }
    if (revealPoints === undefined || revealTimedOut === undefined) return;
    const key = `${runSeed}:${caseIndex}:${revealPoints}:${revealTimedOut}`;
    if (revealAudioKey.current === key) return;
    revealAudioKey.current = key;
    if (revealPoints === 3) gameAudio.play("correct");
    else if (revealTimedOut) gameAudio.play("heartLost");
    else {
      gameAudio.play("wrong");
      playAfter("heartLost", 330);
    }
  }, [isReveal, caseIndex, runSeed, revealPoints, revealTimedOut, playAfter]);
  useEffect(() => {
    if (state.completed && totalScore(state) > meta.bestScore) {
      const next = { ...meta, bestScore: totalScore(state) };
      setMeta(next);
      saveMeta(window.localStorage, userId, next);
    }
  }, [state, meta, userId]);

  const updateMeta = (update: Partial<Meta>) => setMeta((previous) => {
    const next = { ...previous, ...update };
    saveMeta(window.localStorage, userId, next);
    return next;
  });
  const dispatch = (action: Action) => {
    const before = stateRef.current;
    const after = reducer(before, action);
    if (action.type === "answer" || action.type === "timeout") {
      gameAudio.stop("countdownTick");
      gameAudio.stop("footstep");
      const result = after.phase === "reveal" ? after.results[currentCase(before).id] : undefined;
      if (result && before.phase === "puzzle") {
        setSettledTime(action.type === "timeout" ? 0 : timeRef.current ?? ROUND_SECONDS);
        setReactionVisible(true);
      }
    } else if (action.type === "attach") {
      gameAudio.stop("countdownTick");
      gameAudio.stop("footstep");
      gameAudio.play("evidence");
      playAfter("notebook", 380);
    } else if (action.type === "advanceBriefing" || action.type === "openCase") {
      const nextSpeaker = action.type === "advanceBriefing" ? BRIEFING[Math.min(before.briefingStep + 1, BRIEFING.length - 1)]?.speaker : null;
      if (action.type === "openCase") gameAudio.play("notebook");
      else if (nextSpeaker === "glitch") gameAudio.play("glitchEntrance");
    } else if (action.type === "pause") {
      clearDelayedAudio();
      gameAudio.stop("countdownTick");
      gameAudio.stop("footstep");
    } else if (action.type === "replay") {
      clearDelayedAudio();
      gameAudio.stop();
      gameAudio.play("menuOpen");
    }
    if (action.type === "submitTutorial" && after.phase === "tutorialReady" && !meta.tutorialDone) updateMeta({ tutorialDone: true });
    if (action.type === "skipTutorial" && after.phase === "puzzle" && !meta.tutorialDone) updateMeta({ tutorialDone: true });
    rawDispatch(action);
  };
  // Play reporting for the admin dashboard: one step per chart, the recommendation, then the ending.
  const play = usePlayTracker("behind-the-dots");
  const solvedCharts = Object.keys(state.results).length;
  useEffect(() => {
    if (state.phase === "reveal" && solvedCharts > 0) play.progress({ step: solvedCharts, steps: CASES.length + 1, label: `الرسم ${solvedCharts}` });
    if (state.phase === "recommendationFeedback") play.progress({ step: CASES.length + 1, steps: CASES.length + 1, label: "التوصية" });
  }, [play, state.phase, solvedCharts]);
  useEffect(() => {
    if ((state.phase !== "ending" && state.phase !== "debrief") || !state.ending) return;
    const correct = Object.values(state.results).filter((r) => r && r.guess === r.actual).length;
    play.finish({ result: state.ending === "perfect" || state.ending === "saved" ? "success" : "fail", ending: state.ending, score: correct, scoreMax: CASES.length, step: CASES.length + 1, steps: CASES.length + 1, label: "النهاية" });
  }, [play, state.phase, state.ending]); // eslint-disable-line react-hooks/exhaustive-deps
  const exitGame = useGamePlatformExit(() => {
    const pausedState = reducer(stateRef.current, { type: "pause" });
    saveState(window.localStorage, userId, pausedState);
    rawDispatch({ type: "pause" });
    clearDelayedAudio();
    gameAudio.pause();
  });
  dispatchRef.current = dispatch;

  const finishEnding = useCallback(() => {
    gameAudio.stopEndingMusic();
    rawDispatch({ type: "finishEnding" });
  }, []);
  useEffect(() => {
    gameAudio.setMuted(meta.muted);
    gameAudio.setBusVolume("music", meta.musicVolume);
    gameAudio.setBusVolume("sfx", meta.sfxVolume);
    gameAudio.setBusVolume("ambience", meta.ambienceVolume);
  }, [meta]);
  useEffect(() => {
    if (state.paused) gameAudio.pause();
    else gameAudio.resume();
  }, [state.paused]);
  useEffect(() => () => { clearDelayedAudio(); gameAudio.dispose(); }, [clearDelayedAudio]);

  const challengeReady = state.phase === "puzzle" && readyCase === state.caseIndex;
  const time = useCountdown(
    challengeReady && !state.practiceAfterCapture,
    state.paused,
    state.remainingSeconds,
    () => dispatch({ type: "setTimer", seconds: Math.max(0, stateRef.current.remainingSeconds - 1) }),
    () => dispatch({ type: "timeout" }),
  );
  timeRef.current = time;
  const ticking = challengeReady && state.phase === "puzzle" && !state.practiceAfterCapture;
  const lastTick = useRef<number | null>(null);
  useEffect(() => {
    const next = nextCountdownTick(time ?? 0, ticking, state.paused, lastTick.current);
    lastTick.current = next.lastPlayed;
    if (next.play) gameAudio.play("countdownTick");
    else gameAudio.stop("countdownTick");
  }, [time, ticking, state.paused, state.caseIndex]);
  useEffect(() => {
    if (!ticking || state.paused) { gameAudio.stop("footstep"); return; }
    gameAudio.play("footstep");
    const id = window.setInterval(() => gameAudio.play("footstep"), 360);
    return () => { window.clearInterval(id); gameAudio.stop("footstep"); };
  }, [ticking, state.paused, state.caseIndex]);
  if (!loaded) return <div className="btd-loading" />;

  const activeResult = state.phase === "reveal" ? state.results[currentCase(state).id] : undefined;
  const resultMood = activeResult ? activeResult.points === 3 ? "win" : activeResult.timedOut ? "timeout" : "wrong" : null;
  const shot = state.phase === "briefing" ? "dialogue" : state.phase === "tutorial" ? "notebook" : state.phase === "puzzle" ? "chart" : state.phase === "reveal" ? reactionVisible ? "reaction" : "chart" : state.phase === "ending" ? "ending" : state.phase === "debrief" ? "results" : state.phase === "cover" ? "cover" : "plan";
  const speaker = state.phase === "briefing" ? BRIEFING[state.briefingStep]!.speaker : undefined;
  const worldMood = resultMood ?? (state.phase === "debrief" ? state.ending === "glitch" || state.ending === "wrongPlan" ? "ending-glitch" : state.ending === "perfect" ? "ending-win" : "ending-saved" : state.phase === "puzzle" && (time ?? ROUND_SECONDS) <= 5 ? "urgent" : state.phase === "tutorialReady" ? "win" : "calm");

  return (
    <div className={`behind-dots btd-app shot-${shot} ${state.paused ? "is-paused" : ""} ${resultMood ? `outcome-${resultMood}` : ""}`} dir="rtl" lang="ar" onPointerDownCapture={() => gameAudio.unlock()} onClickCapture={handleAudioClickCapture}>
      <div className="btd-app-backdrop" />
      <div className="btd-shell">
        <MarketStage mood={worldMood} speaker={speaker} briefingStep={state.phase === "cover" ? -1 : state.phase === "briefing" ? state.briefingStep : undefined} className="btd-world" />
        {state.phase !== "cover" && state.phase !== "debrief" && (
          <GameHeader state={state} time={state.phase === "reveal" ? settledTime : time} paused={state.paused} muted={meta.muted} audioVolumes={{ music: meta.musicVolume, sfx: meta.sfxVolume, ambience: meta.ambienceVolume }} onPause={() => dispatch({ type: "pause" })} onExit={exitGame} onMute={() => updateMeta({ muted: !meta.muted })} onRestart={() => setConfirmRestart(true)} onVolumeChange={(bus, value) => {
            if (bus === "music") updateMeta({ musicVolume: value });
            else if (bus === "sfx") updateMeta({ sfxVolume: value });
            else updateMeta({ ambienceVolume: value });
          }} />
        )}
        {confirmRestart && (
          <div role="alertdialog" aria-modal="true" aria-labelledby="btd-restart-title" style={{ position: "fixed", inset: 0, zIndex: 200, display: "grid", placeItems: "center", background: "rgba(0,0,0,.6)", padding: 16 }}>
            <div style={{ background: "#fff8ec", color: "#2a2118", borderRadius: 16, padding: 20, maxWidth: 340, width: "100%", textAlign: "center" }}>
              <p id="btd-restart-title" style={{ fontWeight: 700, marginBottom: 14 }}>تبدأ من الأول؟ تقدم الجولة الحالية هيتمسح.</p>
              <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                <button type="button" className="btd-button btd-button-primary" style={{ minHeight: 44 }} onClick={() => { setConfirmRestart(false); dispatch({ type: "replay" }); }}>ابدأ من الأول</button>
                <button type="button" className="btd-button" style={{ minHeight: 44 }} onClick={() => setConfirmRestart(false)}>كمّل اللعب</button>
              </div>
            </div>
          </div>
        )}
        {(state.phase === "cover" || state.phase === "debrief") && <div className="btd-corner-home"><IconButton label="العودة إلى الألعاب" onClick={exitGame}><House /></IconButton></div>}

        {state.phase === "cover" && (
          <section className="btd-cover screen-enter">
            <div className="btd-cover-copy">
              <span className="btd-eyebrow">THE ANALYST · مغامرة تحليلية</span>
              <h1>ورا النقط</h1>
              <p className="btd-cover-tagline">أنقذ عربية ليلى</p>
              <p>ساعدها تقرأ دفتر الأيام وتختار خطة تستاهل التجربة.</p>
              {legacyNotice && <div className="btd-legacy-note" role="status">اتحدّثت قواعد اللعبة. تقدم جولتك القديمة لسه محفوظ زي ما هو؛ ابدأ جولة جديدة بالقواعد الحالية.</div>}
              <button className="btd-button btd-button-primary" data-audio-kind="menuOpen" onClick={() => { play.start(); dispatch({ type: "start", seed: createRunSeed(state.runSeed) }); }}>يلا نساعد ليلى! <ArrowLeft /></button>
              {meta.tutorialDone && <button className="btd-button btd-button-quiet" data-audio-kind="menuOpen" onClick={() => { play.start(); dispatch({ type: "start", seed: createRunSeed(state.runSeed) }); window.setTimeout(() => dispatch({ type: "skipTutorial", tutorialEverDone: true }), 0); }}>ابدأ التحديات مباشرة <ArrowLeft /></button>}
              <a className="btd-return-link" href="/app"><ArrowRight /> ارجع للألعاب</a>
            </div>
          </section>
        )}

        {state.phase === "briefing" && (() => {
          const beat = BRIEFING[state.briefingStep]!;
          const finalBeat = state.briefingStep === BRIEFING.length - 1;
          const speakerName = speaker === "glitch" ? "جليتش" : speaker === "dotty" ? "دوتّي" : "ليلى";
          const portraitPose = actorPoseFor(speaker, "calm", state.briefingStep);
          const nextSpeaker = BRIEFING[Math.min(state.briefingStep + 1, BRIEFING.length - 1)]?.speaker;
          const lineLength = Array.from(beat.text).length;
          const isSpeaking = spokenChars < lineLength;
          const advance = () => isSpeaking ? setSpokenChars(lineLength) : dispatch({ type: finalBeat ? "openCase" : "advanceBriefing" });
          return (
            <section className={`btd-story speaker-${speaker} screen-enter`}>
              <div className="btd-story-bubble" key={state.briefingStep}>
                <img className="btd-speaker-portrait" src={`/assets/behind-dots/v6/${speaker}_${ACTOR_POSES[speaker][portraitPose]}.png`} alt="" />
                <div className="btd-speech-copy">
                  <span className="btd-speaker-name">{speakerName} بتتكلم</span>
                  <span className="btd-eyebrow">{beat.kicker}</span>
                  <h1>{beat.title}</h1>
                  <p aria-label={beat.text}>{Array.from(beat.text).slice(0, spokenChars).join("")}{isSpeaking && <span className="btd-type-caret" aria-hidden="true" />}</p>
                </div>
              </div>
              <div className="btd-story-actions">
                <button className="btd-button btd-button-primary" data-audio-kind={finalBeat && !isSpeaking || !isSpeaking && nextSpeaker === "glitch" ? "none" : undefined} onClick={advance}>{isSpeaking ? "كمّل الكلام" : finalBeat ? "افتح الدفتر" : "كمّل الحكاية"} <ArrowLeft /></button>
                <button className="btd-button btd-button-quiet" onClick={() => dispatch({ type: "skipStory" })}>تخطّي الحكاية</button>
                {meta.tutorialDone && <button className="btd-button btd-button-quiet" onClick={() => dispatch({ type: "skipTutorial", tutorialEverDone: true })}>تخطّي التدريب</button>}
              </div>
              <div className="btd-story-progress" aria-label={`مشهد ${state.briefingStep + 1} من ${BRIEFING.length}`}>{BRIEFING.map((_, i) => <span key={i} className={i <= state.briefingStep ? "is-active" : ""} />)}</div>
            </section>
          );
        })()}

        {state.phase === "tutorial" && (
          <section className="btd-tutorial screen-enter">
            <div className="btd-section-heading"><span className="btd-eyebrow">تدريب من غير وقت</span><h1>كل نقطة بتحكي يوم</h1>{state.tutorialStep === 0 && <p>{TUTORIAL_LINES[0]}</p>}</div>
            <div className="btd-tutorial-sheet">
              <div className="btd-tutorial-step"><span>الخطوة {state.tutorialStep === 0 ? 1 : 2} من 4</span><b>{state.tutorialStep === 0 ? "حطّ يوم من الدفتر على الرسم" : state.tutorialStep === 1 ? "نزّل باقي الأيام" : "الأيام كلها… ماشية فين؟"}</b></div>
              {state.tutorialStep === 0 && <div className="btd-tutorial-day-card"><span>ليلى بتقرا من الدفتر</span><b>«اليوم ده جالنا {TUTORIAL.xs[5]} زوار… وبعنا {TUTORIAL.ys[5]} كوبايات»</b><small>دوّر على {TUTORIAL.xs[5]} تحت، و{TUTORIAL.ys[5]} على الجنب، والمس مكان ما يتقابلوا.</small></div>}
              <div className="btd-plot-frame btd-tutorial-plot">
                <ScatterPlot
                  xs={TUTORIAL.xs}
                  ys={TUTORIAL.ys}
                  xLabel={TUTORIAL.xLabel}
                  yLabel={TUTORIAL.yLabel}
                  highlight={state.tutorialStep === 0 ? 5 : null}
                  visiblePointIndices={state.tutorialStep === 0 ? [] : state.tutorialStep === 1 ? [5] : undefined}
                  plotTarget={state.tutorialStep === 0 ? { x: TUTORIAL.xs[5]!, y: TUTORIAL.ys[5]! } : undefined}
                  targetHint={Math.min(2, tutorialMisses) as 0 | 1 | 2}
                  dropStagger={state.tutorialStep === 2 ? 110 : 25}
                  onPlotClick={state.tutorialStep === 0 ? (point) => {
                    const xTolerance = (Math.max(...TUTORIAL.xs) - Math.min(...TUTORIAL.xs)) * 0.12;
                    const yTolerance = (Math.max(...TUTORIAL.ys) - Math.min(...TUTORIAL.ys)) * 0.12;
                    if (Math.abs(point.x - TUTORIAL.xs[5]!) <= xTolerance && Math.abs(point.y - TUTORIAL.ys[5]!) <= yTolerance) {
                      setTutorialPlacementError(false);
                      dispatch({ type: "revealTutorialPoint" });
                    } else {
                      setTutorialMisses((misses) => misses + 1);
                      setTutorialPlacementError(true);
                    }
                  } : undefined}
                  showGuide={state.tutorialStep > 0}
                />
              </div>
              {state.tutorialStep === 0 && tutorialPlacementError && <p className="btd-tutorial-hint" role="status">{tutorialMisses >= 2 ? "المس جوه الدايرة." : "قريب! مشّي صباعك على الخطين اللي ظهروا وجرّب تاني."}</p>}
              {state.tutorialStep === 1 && <div className="btd-tutorial-coordinate" role="status">{TUTORIAL_LINES[1]} <b>الزوار: {TUTORIAL.xs[5]} · الكوبايات: {TUTORIAL.ys[5]}</b></div>}
              {state.tutorialStep === 1 && <button className="btd-button btd-button-primary btd-tutorial-action" onClick={() => dispatch({ type: "showTutorialDays" })}>نزّل باقي أيام الدفتر <ArrowLeft /></button>}
              {state.tutorialStep === 2 && <>
                <p className="btd-tutorial-question">{TUTORIAL_LINES[2]}</p>
                <div className="btd-pattern-options btd-tutorial-options">
                  {patternChoices.map((choice) => <button key={choice.id} type="button" className={`btd-pattern-button ${state.tutorialGuess === choice.id ? "is-selected" : ""}`} aria-pressed={state.tutorialGuess === choice.id} onClick={() => dispatch({ type: "setGuess", value: choice.id })}><span className="btd-pattern-symbol">{choice.symbol}</span><span><strong>{choice.label}</strong><small>{choice.detail}</small></span></button>)}
                </div>
                {state.tutorialAttempts > 0 && <p className="btd-tutorial-hint" role="status">بص للنقط كلها مع بعض، مش لنقطة واحدة. المحاولة دي من غير خصم قلوب.</p>}
                <button className="btd-button btd-button-primary btd-tutorial-action" data-audio-kind="menuOpen" disabled={!state.tutorialGuess} onClick={() => dispatch({ type: "submitTutorial" })}>{state.tutorialAttempts > 0 ? "جرّب تاني" : "اتأكد من إجابتك"} <ArrowLeft /></button>
                {meta.tutorialDone && <button className="btd-button btd-button-quiet" onClick={() => dispatch({ type: "skipTutorial", tutorialEverDone: true })}>تخطّي التدريب</button>}
              </>}
            </div>
          </section>
        )}

        {state.phase === "tutorialReady" && readyStage === "trace" && (
          <section className="btd-ready btd-ready-trace screen-enter">
            <div className="btd-ready-card">
              <span className="btd-eyebrow">الخطوة 3 من 4 · دوتّي بترسم الاتجاه</span>
              <h1>{state.tutorialAttempts > 1 ? "خلّينا نشوفها سوا" : "بالضبط!"}</h1>
              <div className="btd-plot-frame btd-trace-plot"><ScatterPlot xs={TUTORIAL.xs} ys={TUTORIAL.ys} xLabel={TUTORIAL.xLabel} yLabel={TUTORIAL.yLabel} showFit dropStagger={0} /></div>
              <div className="btd-plan-speech btd-dotty-speech"><img src="/assets/behind-dots/v6/dotty_celebrate.png" alt="" /><p><b>دوتّي</b> {state.tutorialAttempts > 1 ? "بص على الخط: لما الزوار بيزيدوا، البيع بيزيد معاهم. ده اسمه علاقة طردية ↗" : "شايف الخط؟ النقط بشكل عام طالعة، ده اسمه علاقة طردية ↗. مش لازم كل نقطة تقعد على الخط بالظبط."}</p></div>
              <button className="btd-button btd-button-primary" onClick={() => setReadyStage("warmup")}>آخر خطوة: اختبر عينك <ArrowLeft /></button>
            </div>
          </section>
        )}

        {state.phase === "tutorialReady" && readyStage === "warmup" && (
          <section className="btd-ready btd-warmup screen-enter">
            <div className="btd-ready-card">
              <span className="btd-eyebrow">الخطوة 4 من 4 · من غير وقت ولا قلوب</span>
              <h1>اختبر عينك</h1>
              <div className="btd-results-dialogue btd-warmup-glitch"><img src="/assets/behind-dots/v6/glitch_taunt.png" alt="" /><span>جليتش:</span> {WARMUP_GLITCH}</div>
              <p className="btd-warmup-instruction">كل رسم من دول شكله إيه؟</p>
              <div className="btd-warmup-list">
                {seededOrder(WARMUP_CHARTS, (state.runSeed ?? 7) + 5).map((chart, index) => {
                  const solved = warmupSolved.includes(chart.id);
                  const missed = warmupMiss?.chart === chart.id;
                  return (
                    <div key={chart.id} className={`btd-warmup-row ${solved ? "is-solved" : ""} ${missed ? "is-missed" : ""}`}>
                      <div className="btd-warmup-chart" aria-label={`رسم ${index + 1}`}><ScatterPlot xs={chart.xs} ys={chart.ys} xLabel="" yLabel="" compact dropStagger={40} /></div>
                      <div className="btd-warmup-options" role="group" aria-label={`اختار شكل الرسم ${index + 1}`}>
                        {solved ? <b className="btd-warmup-done">✓ {RELATION_LABELS[chart.id]}</b> : patternChoices.map((choice) => (
                          <button key={choice.id} type="button" className="btd-warmup-option" aria-label={choice.label} onClick={() => {
                            if (choice.id === chart.id) { setWarmupSolved((done) => done.includes(chart.id) ? done : [...done, chart.id]); setWarmupMiss(null); gameAudio.play("correct"); }
                            else { setWarmupMiss({ chart: chart.id, guess: choice.id }); gameAudio.play("wrong"); }
                          }}><span>{choice.symbol}</span>{choice.label}</button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              {warmupMiss && <p className="btd-tutorial-hint" role="status">{WARMUP_HINT}</p>}
              <button className="btd-button btd-button-primary" disabled={warmupSolved.length < WARMUP_CHARTS.length} onClick={() => setReadyStage("go")}>{warmupSolved.length < WARMUP_CHARTS.length ? `فاضل ${WARMUP_CHARTS.length - warmupSolved.length}` : "عينك جاهزة… يلا"} <ArrowLeft /></button>
            </div>
          </section>
        )}

        {state.phase === "tutorialReady" && readyStage === "go" && (
          <section className="btd-ready screen-enter">
            <div className="btd-ready-card">
              <span className="btd-eyebrow">خلص التدريب · من هنا فيه وقت وقلوب</span>
              <h1>عينك اتظبطت!</h1>
              <p>من هنا مفيش مساعدة: 4 صفحات من دفتر ليلى، كل غلطة بقلب، وجليتش بيجري ورا دوتّي.</p>
              <div className="btd-ready-rules"><HeartsBadge count={3} /><span>3 قلوب</span><i /><Clock3 /><span>20 ثانية لكل صفحة</span></div>
              <p>جليتش: «20 ثانية بس للصفحة… ومش هستناك!»</p>
              <button className="btd-button btd-button-primary" data-audio-kind="menuOpen" onClick={() => dispatch({ type: "startChallenges" })}>ابدأ التحديات <ArrowLeft /></button>
            </div>
          </section>
        )}

        {(state.phase === "puzzle" || state.phase === "reveal") && (() => {
          const storyCase = currentCase(state);
          const result = state.phase === "reveal" ? state.results[storyCase.id] : undefined;
          const mood = result ? (result.points === 3 ? "win" : result.timedOut ? "timeout" : "wrong") : time !== undefined && time <= 5 ? "urgent" : "calm";
          return (
            <section className={`btd-challenge screen-enter ${result ? `is-${mood}` : ""} ${result && reactionVisible ? "cinema-on" : ""}`}>
              <div className="btd-challenge-content">
                <div className="btd-case-heading"><span className="btd-eyebrow">صفحة {state.caseIndex + 1} من 4 · {storyCase.title}</span>{!result && <p>{CASE_LINES[storyCase.id]}</p>}</div>
                <div className="btd-chart-sheet" key={`page-${state.caseIndex}`}>
                  <div className="btd-sheet-topline"><span className="btd-sticker">دفتر ليلى</span><span className="btd-chart-label">رسم النقط</span></div>
                  <div className="btd-plot-frame btd-main-plot">
                    <ScatterPlot xs={storyCase.xs} ys={storyCase.ys} xLabel={storyCase.xLabel} yLabel={storyCase.yLabel} showFit={Boolean(result && result.actual !== "none")} dropStagger={55} />
                  </div>
                  <div className="btd-challenge-side">
                    <h1 className="btd-case-question">{storyCase.question}</h1>
                    {result ? (
                      <div className={`btd-result-reaction reaction-${mood}`} aria-live="polite">
                        <div className="btd-reaction-stamp">{result.timedOut ? "خلص الوقت!" : result.points === 3 ? "صح جدًا!" : "مش دي!"}</div>
                        <p>{REACTION_LINES[storyCase.id][result.timedOut ? "timeout" : result.points === 3 ? "win" : "wrong"]}</p>
                        {result.points !== 3 && <p className="btd-why-line"><strong>الصح كان: {RELATION_LABELS[result.actual]}.</strong> {storyCase.insight}</p>}
                        <div className="btd-reaction-footer">{result.points === 3 && <strong className="btd-relation-reveal">{RELATION_LABELS[result.actual]}</strong>}<HeartsBadge count={state.hearts} />{result.points === 3 && <b className="btd-score-pop">+20</b>}</div>
                        <button className="btd-button btd-button-primary btd-next-button" data-audio-kind="none" onClick={() => dispatch({ type: "attach" })}>{state.hearts === 0 ? "شوف اللي حصل" : state.caseIndex === CASES.length - 1 ? "ساعد ليلى تختار خطة بكرة" : "اقلب الصفحة"} <ArrowLeft /></button>
                      </div>
                    ) : (
                      <div className="btd-pattern-options" aria-label="اختار اتجاه العلاقة">
                        {seededOrder(patternChoices, (state.runSeed ?? 7) + state.caseIndex * 31 + 1).map((choice) => <button key={choice.id} type="button" className="btd-pattern-button" disabled={!challengeReady} onClick={() => dispatch({ type: "answer", value: choice.id })}><span className="btd-pattern-symbol">{choice.symbol}</span><span><strong>{choice.label}</strong></span></button>)}
                      </div>
                    )}
                  </div>
                </div>
                {result && reactionVisible && <ReactionCinema kind={mood as "win" | "wrong" | "timeout"} practiceCapture={state.hearts === 0} onSkip={() => state.hearts === 0 ? dispatch({ type: "attach" }) : setReactionVisible(false)} />}
                {state.phase === "puzzle" && <ChaseLane seconds={time ?? ROUND_SECONDS} paused={state.paused} running={time !== undefined} hearts={state.hearts} taunt={GLITCH_TAUNTS[storyCase.id]} />}
              </div>
            </section>
          );
        })()}

        {state.phase === "recommendation" && (
          <section className="btd-recommendation screen-enter">
            <div className="btd-recommend-card">
              <span className="btd-eyebrow">دفتر ليلى · خطوة واحدة أخيرة</span>
              <h1>خطة بكرة</h1>
              <div className="btd-plan-speech"><img src="/assets/behind-dots/leila-v5.png" alt="" /><p className="btd-recommend-intro"><b>ليلى بتسأل مرة واحدة</b> {MEETING_LINE}</p></div>
              <div className="btd-evidence-strip" aria-label="ملخص العلاقات">
                {state.evidence.map((id) => {
                  const c = CASES.find((item) => item.id === id)!;
                  const r = state.results[id];
                  return <div className="btd-evidence-chip" key={id}><b>{c.title}</b><span>{r?.points === 3 ? `✓ ${RELATION_LABELS[r.actual]}` : "✗ الصفحة دي فاتتك"}</span></div>;
                })}
              </div>
              <h2>أنهي خطة أنسب نبدأ نجربها بناءً على البيانات اللي شفناها؟</h2>
              <div className="btd-recommend-once">اختيار واحد بس · ركّز في الدليل وخد قرارك</div>
              <div className="btd-recommend-options">
                {seededOrder(CHOICES, (state.runSeed ?? 7) + 97).map((choice, index) => <button type="button" key={choice.id} onClick={() => dispatch({ type: "recommendationAnswer", choice: choice.id })} className="btd-recommend-option"><span>{["أ", "ب", "ج"][index]}</span>{choice.text}<ArrowLeft /></button>)}
              </div>
            </div>
          </section>
        )}

        {state.phase === "ending" && state.ending && <EndingSequence ending={state.ending} paused={state.paused} onComplete={finishEnding} />}
        {state.phase === "debrief" && state.ending && <Results state={state} onReplay={() => dispatch({ type: "replay" })} />}

        {state.paused && <div className="btd-pause-overlay" role="dialog" aria-modal="true" aria-labelledby="pause-title"><div className="btd-pause-card"><span className="btd-eyebrow">وقفة صغيرة</span><h2 id="pause-title">دوتّي مستنية</h2><p>الوقت وقف. كل حاجة محفوظة.</p><button className="btd-button btd-button-primary" onClick={() => dispatch({ type: "resume" })}><Play /> كمّل اللعب</button><button className="btd-button btd-button-quiet" onClick={exitGame}>ارجع للألعاب <ArrowRight /></button></div></div>}
      </div>
    </div>
  );
}

function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setValue(target); return; }
    let frame = 0;
    const started = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / duration);
      setValue(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

function Results({ state, onReplay }: { state: GameState; onReplay: () => void }) {
  const navigate = useNavigate();
  const ending: Ending = state.ending ?? "glitch";
  const copy = ENDING_COPY[ending];
  const won = ending === "perfect" || ending === "saved";
  const correctCount = Object.values(state.results).filter((result) => result?.points === 3).length;
  const recommendation = CHOICES.find((choice) => choice.id === state.recommendationAttempts[0]);
  // 20 points per chart read correctly + 20 for an evidence-based plan, so a wrong plan can never show 100/100.
  const points = correctCount * 20 + (recommendation?.supported ? 20 : 0);
  const shownPoints = useCountUp(points);
  return (
    <section className={`btd-results screen-enter ending-${ending} ${won ? "is-won" : "is-lost"}`}>
      <div className="btd-results-card">
        <div className="btd-results-banner"><span className="btd-eyebrow">{ending === "perfect" ? "فوز كامل · 4 من 4" : ending === "saved" ? "فوز · الخطة صح" : ending === "wrongPlan" ? "خسارة · الخطة غلط" : "خسارة · القلوب خلصت"}</span>
          <h1>{copy.title}</h1></div>
        <p>{copy.line}</p>
        <div className="btd-ending-medals" role="img" aria-label={`${correctCount} نجوم من 4 لإجابات الرسوم`}>
          {[0, 1, 2, 3].map((star) => <span key={star} className={star < correctCount ? "is-earned" : ""} style={{ "--medal-order": star } as CSSProperties}>★</span>)}
          <small>{correctCount} من 4 صفحات صح</small>
        </div>
        <div className="btd-results-score"><strong>{shownPoints}<small>/ 100</small></strong><span>النقاط</span><HeartsBadge count={state.hearts} /></div>
        <div className="btd-results-dialogue"><img src={`/assets/behind-dots/v6/glitch_${won ? "stumble" : "taunt"}.png`} alt="" /><span>جليتش:</span> {copy.glitch}</div>
        <div className={`btd-ending-choice ${recommendation ? (recommendation.supported ? "is-right" : "is-wrong") : ""}`}><b>التوصية النهائية</b><p>{recommendation ? <>{recommendation.supported ? "✓ " : "✗ "}{recommendation.text}<small>{recommendation.why}</small></> : "القلوب خلصت قبل ما نوصل لخطة بكرة."}</p></div>
        <div className="btd-results-relations">{state.evidence.map((id) => {
          const c = CASES.find((item) => item.id === id)!;
          const r = state.results[id];
          return <div key={id} className={r?.points === 3 ? "is-right" : "is-wrong"}><b>{r?.points === 3 ? "✓" : "✗"} {c.title}</b><span>{r ? (r.points === 3 ? RELATION_LABELS[r.actual] : `الصح: ${RELATION_LABELS[r.actual]}`) : ""}</span></div>;
        })}</div>
        <p className="btd-causality-note">النقط بتوضح ارتباط في الأيام اللي سجلناها؛ التجربة والقياس يساعدوا نعرف أكتر.</p>
        <div className="btd-results-actions"><PostGameRating gameId="behind-the-dots"><button className="gf-endflow-action is-primary" data-audio-kind="none" onClick={onReplay}><RotateCcw /> العب مرة تانية</button><button className="gf-endflow-action" onClick={() => navigate("/app")}>ارجع للألعاب <ArrowRight /></button></PostGameRating></div>
      </div>
    </section>
  );
}
