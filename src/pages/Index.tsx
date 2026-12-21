import { useState, useEffect, useCallback, useRef, useSyncExternalStore } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { readPFGameSnapshot, writePFGameSnapshot, clearPFGameSnapshot, setSaveWritable, setSceneScope, type PFScreen } from "@/lib/pf-game-persistence";
import { CompanyBriefingScreen } from "@/components/game/screens/CompanyBriefingScreen";
import { TravelScreen } from "@/components/game/screens/TravelScreen";
import { VelaroStreetScreen } from "@/components/game/screens/VelaroStreetScreen";
import { ArrivalScreen } from "@/components/game/screens/ArrivalScreen";
import { InquiryScreen } from "@/components/game/screens/InquiryScreen";
import { FramingScreen } from "@/components/game/screens/FramingScreen";
import { ReflectionTransition } from "@/components/game/screens/ReflectionTransition";

import { EmailSendScreen } from "@/components/game/screens/EmailSendScreen";
import { MansourReceivesEmailScreen } from "@/components/game/screens/MansourReceivesEmailScreen";
import { IncomingCallScreen } from "@/components/game/screens/IncomingCallScreen";
import { PhoneCallDebriefScreen } from "@/components/game/screens/PhoneCallDebriefScreen";
import { ResultScreen } from "@/components/game/screens/ResultScreen";

import { installPFPause, uninstallPFPause, pauseGame, resumeGame, isGamePaused, subscribePause, discardPausedWork, nativeSetTimeout, nativeClearTimeout, nativeSetInterval, nativeClearInterval } from "@/lib/pf-pause";
import {
  readTimeChallenge,
  startTimeChallenge,
  clearTimeChallenge,
  checkTimeChallengeExpiry,
  submitTimeChallenge,
  subscribeTimeChallenge,
  stopAllMedia,
  challengeStorageKey,
  pauseTimeChallenge,
  resumeTimeChallenge,
  heartbeatTimeChallenge,
  freezeAfterReload,
  adoptLegacyRound,
  remainingMs,
  TIME_CHALLENGE_DURATION_MS,
} from "@/lib/pf-time-challenge";
import { trackRound } from "@/lib/analytics/rounds";
import { usePlayTracker } from "@/lib/analytics/usePlayTracker";
import { claimRound, releaseRound } from "@/lib/pf-round-owner";
import { isUpdatePending, subscribeUpdate, applyPendingUpdate } from "@/lib/registerAppWorker";
import { stopSceneAmbience, stopAllSceneAudio } from "@/hooks/useSceneAudio";
import { TimeChallengeBar } from "@/components/game/TimeChallengeBar";
import { TimeUpScreen } from "@/components/game/screens/TimeUpScreen";
import { AnalystBrandIntroScreen } from "@/components/game/AnalystBrandIntroScreen";
import { useSound } from "@/hooks/useSoundEffects";
import { PlatformGameControls } from "@/components/game/PlatformGameControls";
import { useGamePlatformExit } from "@/lib/useGamePlatformExit";
import { PFGameProvider, usePFGame } from "@/contexts/PFGameContext";
import { ScreenTransition } from "@/components/game/ScreenTransition";
import { ProgressTimeline } from "@/components/game/ProgressTimeline";
import { SCREEN_ASSETS, getNextScreen } from "@/lib/pf-case/asset-manifest";
import { preloadImage, preloadAudio, runWithConcurrency } from "@/lib/assetPreloader";

/** Admin report milestones: step number and formal label per screen. */
const PF_STEPS = 4;
const PF_MILESTONES: Partial<Record<string, [number, string]>> = { inquiry: [1, "جمع المعلومات"], framing: [2, "صياغة المشكلة"], "email-send": [3, "إرسال التقرير"] };

type Screen =
  | "company-briefing"
  | "travel"
  | "velaro-street"
  | "arrival"
  | "inquiry"
  | "reflection"
  | "framing"
  | "email-send"
  | "mansour-receives"
  | "incoming-call"
  | "phone-call"
  | "result";

/** Reads the saved round once per mount, reconciling it with the time challenge. */
function bootRound(uid: string) {
  freezeAfterReload(uid);
  const saved = readPFGameSnapshot(uid);
  let challenge = readTimeChallenge(uid);
  if (saved && !challenge && !saved.gameState.framingSubmitted) challenge = adoptLegacyRound(uid);
  const resumable = !!saved && saved.screen !== "result" && !!challenge;
  // Restored rounds wait for "متابعة اللعب" — nothing plays before the player's tap.
  if (resumable) { pauseGame(); pauseTimeChallenge(uid); }
  return { saved, resumable, orphaned: !saved && !!challenge };
}

const GameContent = () => {
  const { resetGame, state: pfState, consumeRestartFlag } = usePFGame();

  const { user } = useAuth();
  const uid = user?.id ?? "";
  const introStorageKey = `the-analyst-brand-intro-seen:${uid}`;
  const [{ saved, orphaned }] = useState(() => bootRound(uid));
  const { isSoundEnabled, setIsSoundEnabled } = useSound();

  const [currentScreen, setCurrentScreen] = useState<Screen>(() => {
    const restored = saved?.screen;
    return !restored || restored === "replay-briefing" ? "company-briefing" : restored;
  });

  // Every new round starts from the cover's «ابدأ الآن», which starts the timer.
  const [showBrandIntro, setShowBrandIntro] = useState(() => !saved);

  const [transitioning, setTransitioning] = useState(false);

  // ---- Time challenge (active-play clock persisted per user) ----
  const challengeRaw = useSyncExternalStore(
    subscribeTimeChallenge,
    () => { try { return localStorage.getItem(challengeStorageKey(uid)); } catch { return null; } },
  );
  const challenge = challengeRaw ? readTimeChallenge(uid) : null;
  const expired = !showBrandIntro && challenge?.status === "expired";

  // ---- Admin statistics: read-only observers that never change the round ----
  const statRound = challenge?.roundId;
  const pfActiveMs = useCallback(() => {
    const c = readTimeChallenge(uid);
    return c ? TIME_CHALLENGE_DURATION_MS - remainingMs(c) : undefined;
  }, [uid]);
  useEffect(() => {
    if (!statRound || showBrandIntro || expired) return;
    trackRound(uid, { game: "problem-framing", round_id: statRound, type: "stage", stage: currentScreen, active_ms: pfActiveMs() });
  }, [uid, statRound, currentScreen, showBrandIntro, expired, pfActiveMs]);
  useEffect(() => {
    if (expired && statRound) trackRound(uid, { game: "problem-framing", round_id: statRound, type: "timeout", stage: "time-up", active_ms: pfActiveMs() });
  }, [uid, expired, statRound, pfActiveMs]);
  useEffect(() => {
    if (currentScreen !== "result" || !pfState.outcome || !statRound) return;
    trackRound(uid, { game: "problem-framing", round_id: statRound, type: "complete", stage: "result", active_ms: pfActiveMs(), payload: { outcome: pfState.outcome } });
  }, [uid, currentScreen, pfState.outcome, statRound, pfActiveMs]);
  // ---- Play reporting for the admin dashboard (start, milestones, end) ----
  const play = usePlayTracker("problem-framing");
  useEffect(() => {
    if (!statRound || showBrandIntro || expired) return;
    const milestone = PF_MILESTONES[currentScreen];
    if (milestone) play.progress({ step: milestone[0], steps: PF_STEPS, label: milestone[1] });
  }, [play, statRound, currentScreen, showBrandIntro, expired]);
  useEffect(() => {
    if (expired && statRound) play.finish({ result: "fail", ending: "timeout" });
  }, [play, expired, statRound]);
  useEffect(() => {
    if (currentScreen !== "result" || !pfState.outcome || !statRound) return;
    play.finish({ result: pfState.outcome === "strong" ? "success" : "fail", ending: pfState.outcome, step: PF_STEPS, steps: PF_STEPS, label: "النتيجة" });
  }, [play, currentScreen, pfState.outcome, statRound]);
  const trackStart = useCallback((roundId: string) => {
    play.start();
    trackRound(uid, { game: "problem-framing", round_id: roundId, type: "start", stage: "company-briefing", active_ms: 0, payload: { version: "pf-v1" } });
  }, [uid, play]);
  const expiredRef = useRef(expired);
  expiredRef.current = expired;
  const running = challenge?.status === "active" && challenge.runningSince != null;

  // Scope per-screen progress to this round + screen before children render.
  setSceneScope(uid, `${challenge?.roundId ?? "legacy"}|${currentScreen}`);

  const paused = useSyncExternalStore(subscribePause, isGamePaused);
  const updatePending = useSyncExternalStore(subscribeUpdate, isUpdatePending);
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (!running || !challenge) return;
    const check = () => {
      if (checkTimeChallengeExpiry(uid)) expiredRef.current = true;
    };
    check();
    const id = nativeSetTimeout(check, remainingMs(challenge) + 20);
    const beat = nativeSetInterval(() => heartbeatTimeChallenge(uid), 1000);
    return () => { nativeClearTimeout(id); nativeClearInterval(beat); };
  }, [running, challenge?.runningSince, challenge?.remainingMs, uid]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!expired) return;
    discardPausedWork();
    resumeGame();
    stopSceneAmbience();
    stopAllMedia();
    setTransitioning(false);
  }, [expired]);

  // Screen to persist: a confirmed report or an accepted send resumes at the next step.
  const effectiveScreen = useCallback((screen: Screen, state: typeof pfState): PFScreen => {
    if (screen === "framing" && state.framingSubmitted) return "email-send";
    if (screen === "email-send" && readTimeChallenge(uid)?.status === "submitted") return "mansour-receives";
    return screen as PFScreen;
  }, [uid]);

  const latest = useRef({ currentScreen, pfState, showBrandIntro, expired, transitioning });
  latest.current = { currentScreen, pfState, showBrandIntro, expired, transitioning };

  const saveNow = useCallback(() => {
    const l = latest.current;
    if (l.expired || l.showBrandIntro || l.transitioning || l.pfState.restartFromBeginning) return;
    writePFGameSnapshot(uid, effectiveScreen(l.currentScreen, l.pfState), l.pfState, readTimeChallenge(uid)?.roundId);
  }, [uid, effectiveScreen]);

  const handleSubmitReport = useCallback(() => {
    const ok = submitTimeChallenge(uid, Date.now());
    if (!ok) { expiredRef.current = true; return false; }
    const st = latest.current.pfState;
    const rid = readTimeChallenge(uid)?.roundId;
    if (rid) trackRound(uid, { game: "problem-framing", round_id: rid, type: "submit", stage: "email-send", active_ms: pfActiveMs(),
      payload: { framing: st.framing, history: st.history.map((h) => h.choice), trackEntered: !!st.trackEntered } });
    // Persist the accepted send immediately so a reload continues past the email.
    writePFGameSnapshot(uid, "mansour-receives", latest.current.pfState, readTimeChallenge(uid)?.roundId);
    return true;
  }, [uid, pfActiveMs]);
  const [resetVersion, setResetVersion] = useState(0);
  const transitionTimersRef = useRef<Set<number>>(new Set());
  const scheduleTransition = useCallback((fn: () => void, ms: number) => {
    const id = nativeSetTimeout(() => {
      transitionTimersRef.current.delete(id);
      fn();
    }, ms);
    transitionTimersRef.current.add(id);
    return id;
  }, []);
  const clearTransitionTimers = useCallback(() => {
    transitionTimersRef.current.forEach((id) => nativeClearTimeout(id));
    transitionTimersRef.current.clear();
  }, []);

  useEffect(() => { if (!transitioning) saveNow(); }, [currentScreen, showBrandIntro, pfState, expired, transitioning, saveNow]);

  // ---- Pause: page hidden, app switched, screen locked, route left ----
  const pausable = !showBrandIntro && !expired && currentScreen !== "result";
  const pausableRef = useRef(pausable);
  pausableRef.current = pausable;

  const doPause = useCallback(() => {
    saveNow();
    if (!pausableRef.current) return;
    pauseGame();
    pauseTimeChallenge(uid);
  }, [saveNow, uid]);
  const exitGame = useGamePlatformExit(doPause);

  useEffect(() => {
    installPFPause();
    const onLost = () => {
      saveNow();
      setSaveWritable(false);
      setStale(true);
      pauseGame();
      pauseTimeChallenge(uid);
    };
    setSaveWritable(true);
    claimRound(uid, onLost);
    const onVis = () => { if (document.visibilityState === "hidden") doPause(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", doPause);
    document.addEventListener("freeze", doPause);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", doPause);
      document.removeEventListener("freeze", doPause);
      // Leaving /play (or signing out): save, freeze the clock, silence everything, restore globals.
      clearTransitionTimers();
      saveNow();
      pauseTimeChallenge(uid);
      discardPausedWork(true);
      stopAllSceneAudio();
      stopAllMedia();
      uninstallPFPause();
      releaseRound();
      setSaveWritable(true);
    };
  }, [uid, doPause, saveNow, clearTransitionTimers]);

  const handleContinue = useCallback(() => {
    if (stale) { window.location.reload(); return; }
    claimRound(uid, () => { setSaveWritable(false); setStale(true); pauseGame(); pauseTimeChallenge(uid); });
    resumeTimeChallenge(uid);
    resumeGame();
  }, [stale, uid]);

  const handleUpdateNow = useCallback(() => {
    saveNow();
    applyPendingUpdate();
  }, [saveNow]);

  // Just-in-time prefetch: while the player is on the current screen,
  // start downloading the next screen's images and audio so transitions
  // never show half-loaded media.
  useEffect(() => {
    const next = getNextScreen(currentScreen as keyof typeof SCREEN_ASSETS);
    if (!next) return;
    const group = SCREEN_ASSETS[next];
    if (!group) return;
    const tasks = [
      ...group.images.map((src) => () => preloadImage(src, 6000)),
      ...group.audio.map((src) => () => preloadAudio(src, 6000)),
    ];
    runWithConcurrency(tasks, 4);
  }, [currentScreen]);

  // Handle "restart from beginning" — navigate back to store-arrival scene
  useEffect(() => {
    if (pfState.restartFromBeginning) {
      consumeRestartFlag();
      setTransitioning(true);
      scheduleTransition(() => {
        setCurrentScreen("arrival");
        scheduleTransition(() => setTransitioning(false), 100);
      }, 400);
    }
  }, [pfState.restartFromBeginning, consumeRestartFlag, scheduleTransition]);

  const navigateWithTransition = useCallback(
    (screen: Screen, options?: { reset?: boolean; clearStorage?: boolean; fromTimeUp?: boolean }) => {
      if (expiredRef.current && !options?.fromTimeUp) return;
      setTransitioning(true);

      scheduleTransition(() => {
        if (expiredRef.current && !options?.fromTimeUp) return;
        if (options?.reset) {
          resetGame();
          setResetVersion((version) => version + 1);
        }

        if (options?.clearStorage) {
          clearPFGameSnapshot(uid);
          localStorage.removeItem(`pf-game-submitted:${uid}`);
          localStorage.removeItem(introStorageKey);
          clearTimeChallenge(uid);
        }

        setCurrentScreen(screen);
        if (screen === "company-briefing" && options?.clearStorage) {
          setShowBrandIntro(true);
        }

        scheduleTransition(() => {
          setTransitioning(false);
        }, 100);
      }, 400);
    },
    [introStorageKey, resetGame, scheduleTransition, uid]
  );

  const handleBrandIntroComplete = useCallback(() => {
    try { localStorage.setItem(introStorageKey, "1"); } catch { /* storage may be unavailable */ }
    const roundId = startTimeChallenge(uid).roundId;
    setShowBrandIntro(false);
    // Statistics must never leave the exit animation covering the playable screen.
    try { trackStart(roundId); } catch { /* analytics must not block play */ }
  }, [introStorageKey, uid, trackStart]);

  const handleTimeUpRetry = useCallback(() => {
    resetGame();
    setResetVersion((v) => v + 1);
    clearPFGameSnapshot(uid);
    localStorage.removeItem(`pf-game-submitted:${uid}`);
    localStorage.setItem(introStorageKey, "1");
    setShowBrandIntro(false);
    setCurrentScreen("company-briefing");
    const roundId = startTimeChallenge(uid).roundId;
    try { trackStart(roundId); } catch { /* analytics must not block play */ }
  }, [introStorageKey, resetGame, uid, trackStart]);

  const handleTimeUpBack = useCallback(() => {
    resetGame();
    setResetVersion((v) => v + 1);
    clearPFGameSnapshot(uid);
    localStorage.removeItem(`pf-game-submitted:${uid}`);
    localStorage.removeItem(introStorageKey);
    setCurrentScreen("company-briefing");
    setShowBrandIntro(true);
    clearTimeChallenge(uid);
  }, [introStorageKey, resetGame, uid]);

  const handleNavigate = useCallback(
    (screen: string) => {
      if (screen === "company-briefing") {
        navigateWithTransition("company-briefing", {
          reset: true,
          clearStorage: true,
        });
        return;
      }

      navigateWithTransition(screen as Screen);
    },
    [navigateWithTransition]
  );

  const handleResetProgress = useCallback(() => {
    // Restart is allowed from the paused settings sheet; abandon the old scene's queued work.
    discardPausedWork(true);
    resumeGame();
    navigateWithTransition("company-briefing", {
      reset: true,
      clearStorage: true,
    });
  }, [navigateWithTransition]);

  if (expired) {
    return (
      <div className="game-surface min-h-screen supports-[height:100dvh]:min-h-[100dvh] bg-background">
        <TimeUpScreen onRetry={handleTimeUpRetry} onBackToStart={handleTimeUpBack} />
      </div>
    );
  }

  const showSettings = !showBrandIntro && currentScreen !== 'result';
  const showTimer = !showBrandIntro && challenge?.status === "active";
  const showTimeline = !showBrandIntro && !["company-briefing", "result"].includes(currentScreen);

  return (
    <div className="game-surface min-h-screen supports-[height:100dvh]:min-h-[100dvh] bg-background">
      <ScreenTransition isActive={transitioning} />

      {orphaned && showBrandIntro && <div role="status" className="fixed inset-x-4 top-20 z-50 mx-auto max-w-lg rounded-lg border border-amber-500 bg-game-paper p-3 text-center text-game-ink">تعذّر استعادة الجولة السابقة لأن بيانات المشهد غير مكتملة. بدء جولة جديدة سيبدأ مؤقّتًا جديدًا.</div>}

      {showTimeline && <ProgressTimeline currentScreen={currentScreen} />}

      {showTimer && challenge && <TimeChallengeBar challenge={challenge} belowTimeline={showTimeline} />}

      {/* One pause menu for every pause (menu, leaving the app, a reload): restart and sound sit in it directly. */}
      <PlatformGameControls onHome={exitGame} onPause={doPause} onResume={handleContinue} onRestart={showSettings ? handleResetProgress : undefined}
        canPause={pausable && !paused} paused={(paused || stale) && pausable} sound={isSoundEnabled} onToggleSound={() => setIsSoundEnabled(!isSoundEnabled)}
        updatePending={updatePending && !stale} onUpdate={handleUpdateNow} />

      <div key={`${currentScreen}-${resetVersion}`}>
        {showBrandIntro && currentScreen === "company-briefing" && (
          <AnalystBrandIntroScreen onComplete={handleBrandIntroComplete} />
        )}

        {!showBrandIntro && currentScreen === "company-briefing" && (
          <CompanyBriefingScreen onComplete={() => handleNavigate("travel")} />
        )}

        {currentScreen === "travel" && (
          <TravelScreen onComplete={() => handleNavigate("velaro-street")} />
        )}

        {currentScreen === "velaro-street" && (
          <VelaroStreetScreen onComplete={() => handleNavigate("arrival")} />
        )}

        {currentScreen === "arrival" && (
          <ArrivalScreen onComplete={() => handleNavigate("inquiry")} />
        )}

        {currentScreen === "inquiry" && (
          <InquiryScreen onComplete={() => handleNavigate("reflection")} />
        )}

        {currentScreen === "reflection" && (
          <ReflectionTransition onComplete={() => handleNavigate("framing")} />
        )}

        {currentScreen === "framing" && (
          <FramingScreen onComplete={() => handleNavigate("email-send")} />
        )}

        {currentScreen === "email-send" && (
          <EmailSendScreen onComplete={() => handleNavigate("mansour-receives")} onSubmitReport={handleSubmitReport} />
        )}

        {currentScreen === "mansour-receives" && (
          <MansourReceivesEmailScreen onComplete={() => handleNavigate("incoming-call")} />
        )}

        {currentScreen === "incoming-call" && (
          <IncomingCallScreen onAnswer={() => handleNavigate("phone-call")} />
        )}

        {currentScreen === "phone-call" && (
          <PhoneCallDebriefScreen onComplete={() => handleNavigate("result")} />
        )}

        {currentScreen === "result" && (
          <ResultScreen onNavigate={handleNavigate} />
        )}
      </div>
    </div>
  );
};

const Index = () => {
  const {user} = useAuth();
  if (!user) return null;
  return <PFGameProvider key={user.id} userId={user.id}><GameContent key={user.id} /></PFGameProvider>;
};

export default Index;
