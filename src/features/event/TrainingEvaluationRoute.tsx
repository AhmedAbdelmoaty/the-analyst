import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Game from "@/features/training-evaluation/Game";
import type { State } from "@/features/training-evaluation/engine";
import { eventBegin, eventCallEnded, eventJoin, eventSubmit } from "./eventApi";
import { useAuth } from "@/contexts/AuthContext";

/** Waits before each retry, so a short network drop does not burn every attempt within milliseconds. */
const BACKOFF_MS = [0, 1000, 2000, 4000, 8000, 15000];
const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

async function withRetry(attempt: () => Promise<boolean>): Promise<boolean> {
  for (const wait of BACKOFF_MS) {
    if (wait) await sleep(wait);
    try { if (await attempt()) return true; } catch { /* retry */ }
  }
  return false;
}

/** Event wrapper: the server times each play from Start now; the ranking appears only after the admin announces results. */
export default function TrainingEvaluationRoute() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [error, setError] = useState("");
  const [resultSaved, setResultSaved] = useState(false);
  // Resolves once the server holds this player's result; "call ended" is only meaningful after that.
  const saved = useRef<{ promise: Promise<void>; resolve: () => void }>();
  if (!saved.current) { let resolve = () => {}; const promise = new Promise<void>((r) => { resolve = r; }); saved.current = { promise, resolve }; }
  useEffect(() => { void eventJoin(); }, []);
  const onStart = useCallback(() => { void withRetry(async () => !(await eventBegin()).error); }, []);
  const onSubmit = useCallback((s: State) => {
    setError("");
    // A timeout is a loss: never submit choices the player did not send before the clock ended.
    const claim = s.timedOut ? null : s.claim;
    const evidence = s.timedOut ? null : s.evidence;
    let notStarted = false;
    void withRetry(async () => {
      const { data, error: failure } = await eventSubmit(claim, evidence);
      notStarted = !failure && data !== true;
      return !failure && data === true;
    }).then((ok) => {
      if (ok) { setResultSaved(true); saved.current?.resolve(); window.dispatchEvent(new Event("event-result-saved")); }
      else setError(notStarted ? "نتيجتك ما اتحسبتش في المسابقة: لازم تدوس Start بعد ما الجولة تبدأ وتخلّص قبل إعلان النتايج." : "حفظ النتيجة ما تمش.");
    });
  }, []);
  const onCallEnd = useCallback(() => {
    void (async () => {
      await saved.current?.promise;
      await withRetry(async () => !(await eventCallEnded()).error);
    })();
  }, []);
  const onDone = useCallback(() => navigate("/event/offer", { replace: true }), [navigate]);
  if (!user) return null;
  return <Game userId={user.id} completionSaved={resultSaved} onStart={onStart} onSubmit={onSubmit} onCallEnd={onCallEnd} onDone={onDone} endActions={error ? <p role="alert">{error}</p> : undefined} />;
}
