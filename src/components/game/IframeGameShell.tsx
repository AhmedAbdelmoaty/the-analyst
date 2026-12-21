import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { leaveToHub } from '@/lib/useGamePlatformExit';
import { PlatformGameControls } from './PlatformGameControls';
import { GameLoadingScreen } from './GameLoadingScreen';
import { PostGameRating } from '@/features/feedback/PostGameRating';
import type { GameId } from '@/features/discovery/catalog';
import { playTracker, type PlayFinish, type PlayProgress } from '@/lib/analytics/plays';

type Action = 'state' | 'pause' | 'resume' | 'settings' | 'sound' | 'restart' | 'prepareExit';
type GameState = { canPause: boolean; paused: boolean; canSettings: boolean; canRestart: boolean; progress: 'new' | 'resumable' | 'complete' | 'unavailable'; sound?: boolean };
type PlayMessage = { event: 'start' | 'progress' | 'finish' } & Partial<PlayProgress & PlayFinish>;
type Reply = { channel: 'the-analyst-game'; version: 1; type: 'state' | 'ack' | 'play'; id?: number; state?: GameState; play?: PlayMessage };

/** The iframe owns gameplay and persistence. The host exposes only acknowledged capabilities. */
export function IframeGameShell({ userId, gameId, title, src, background, cover }: { userId: string; gameId: GameId; title: string; src: string; background: string; cover?: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const frame = useRef<HTMLIFrameElement>(null);
  const sequence = useRef(0);
  const pending = useRef(new Map<number, () => void>());
  const exitTimer = useRef<number | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Weak network: show a loading layer until the game frame loads, and offer a reload if it takes too long.
  useEffect(() => {
    setSlow(false);
    const id = window.setTimeout(() => setSlow(true), 15000);
    return () => window.clearTimeout(id);
  }, [attempt, userId]);

  const command = useCallback((action: Action, done?: () => void) => {
    if (!frame.current?.contentWindow) return;
    const id = ++sequence.current;
    if (done) pending.current.set(id, done);
    frame.current.contentWindow.postMessage({ channel: 'the-analyst-game', version: 1, type: 'command', action, id }, window.location.origin);
  }, []);

  useEffect(() => {
    const callbacks = pending.current;
    const receive = (event: MessageEvent<Reply>) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const data = event.data;
      if (data?.channel !== 'the-analyst-game' || data.version !== 1) return;
      if (data.type === 'play' && data.play) {
        // Play moments from the game; the tracker validates them and binds them to this account.
        const tracker = playTracker(userId, gameId);
        const p = data.play;
        if (p.event === 'start') tracker.start();
        else if (p.event === 'progress' && typeof p.step === 'number' && typeof p.steps === 'number') tracker.progress({ step: p.step, steps: p.steps, label: p.label });
        else if (p.event === 'finish' && (p.result === 'success' || p.result === 'fail')) tracker.finish({ result: p.result, score: p.score, scoreMax: p.scoreMax, ending: p.ending, step: p.step, steps: p.steps, label: p.label });
        return;
      }
      if (data.state) setState(data.state);
      if (data.type === 'ack' && typeof data.id === 'number') {
        pending.current.get(data.id)?.();
        pending.current.delete(data.id);
      }
    };
    window.addEventListener('message', receive);
    return () => { window.removeEventListener('message', receive); callbacks.clear(); if (exitTimer.current !== null) window.clearTimeout(exitTimer.current); };
  }, [userId, gameId]);

  // Leave exactly once: the save acknowledgement and the fallback timer can both fire.
  const left = useRef(false);
  const leave = () => { if (left.current) return; left.current = true; leaveToHub(navigate, location.state); };
  const exit = () => {
    if (waiting) return;
    if (!frame.current?.contentWindow) { leave(); return; }
    setWaiting(true);
    command('prepareExit', () => { if (exitTimer.current !== null) window.clearTimeout(exitTimer.current); leave(); });
    // Same-origin games save synchronously. If the frame was unloaded, keep Home usable.
    exitTimer.current = window.setTimeout(leave, 800);
  };

  return <main className="relative flex h-[100dvh] w-full flex-col overflow-hidden" style={{ background }}>
    <iframe ref={frame} key={`${userId}:${attempt}`} name={userId} title={title} src={src} allow="autoplay" className="block min-h-0 w-full flex-1 border-0" onLoad={() => { setLoaded(true); setState(null); command('state'); }} />
    {!loaded && <GameLoadingScreen className="absolute inset-0 z-30" title={title.split('—')[0].trim()} cover={cover} slow={slow} onRetry={() => { setLoaded(false); setAttempt((n) => n + 1); }} />}
    <PlatformGameControls onHome={exit} onPause={state?.canPause && !state.paused ? () => command('pause') : undefined} onResume={() => command('resume')} onRestart={state?.canRestart && state.progress !== 'complete' ? () => command('restart') : undefined} onSettings={state?.canSettings ? () => command('settings') : undefined} canPause={Boolean(state?.canPause && !state.paused)} canSettings={Boolean(state?.canSettings)} paused={Boolean(state?.paused)} sound={state?.sound} onToggleSound={typeof state?.sound === 'boolean' ? () => command('sound') : undefined} />
    {state?.progress === 'complete' && <div className="gf-iframe-finish-dock" dir="rtl"><PostGameRating gameId={gameId}>
      {state.canRestart && <button type="button" className="gf-endflow-action is-primary" onClick={() => command('restart')}>العب مرة تانية</button>}
      <button type="button" className="gf-endflow-action" onClick={exit}>العودة للألعاب</button>
    </PostGameRating></div>}
  </main>;
}
