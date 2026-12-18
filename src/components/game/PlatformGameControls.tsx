import { useEffect, useRef, useState } from 'react';
import { House, Menu, MessageSquareText, Pause, Play, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';
import { FeedbackSheet } from '@/features/feedback/GameFeedback';

/** Shared platform actions; each game supplies lifecycle actions that it actually supports. */
export interface GameLifecycleControls {
  canPause: boolean;
  pause?: () => void;
  resume?: () => void;
  canRestart: boolean;
  restart?: () => void;
  saveBeforeExit: () => void;
  getProgressStatus: () => 'new' | 'resumable' | 'complete' | 'unavailable';
}

type Props = {
  onHome: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onSettings?: () => void;
  onRestart?: () => void;
  canPause: boolean;
  canSettings?: boolean;
  /** The game paused itself (e.g. the player left the app); show the same paused menu. */
  paused?: boolean;
  /** When a game exposes its sound, the menu toggles it directly instead of opening settings. */
  sound?: boolean;
  onToggleSound?: () => void;
};

/**
 * One corner button for every game: ⏸ while playing (pauses first), ☰ otherwise.
 * The menu sits above each game's own pause layer, so games keep their pause/settings logic unchanged.
 */
export function PlatformGameControls({ onHome, onPause, onResume, onSettings, onRestart, canPause, canSettings = true, paused = false, sound, onToggleSound }: Props) {
  const [open, setOpen] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const pausedByMenu = useRef(false);
  const firstItem = useRef<HTMLButtonElement>(null);
  const playing = canPause && Boolean(onPause);
  // A game that paused itself shows this same menu, never a second pause box.
  const visible = (open || paused) && !feedback;
  const pausedView = pausedByMenu.current || paused;

  useEffect(() => { if (visible) firstItem.current?.focus(); }, [visible]);

  const openMenu = () => {
    pausedByMenu.current = playing;
    if (playing) onPause?.();
    setConfirmRestart(false);
    setOpen(true);
  };
  const close = (resume: boolean) => {
    setOpen(false);
    setConfirmRestart(false);
    if (resume && (pausedByMenu.current || paused)) onResume?.();
    pausedByMenu.current = false;
  };
  // Feedback replaces the menu while it is open; closing it brings the menu back, still paused.
  const openFeedback = () => { setOpen(false); setConfirmRestart(false); setFeedback(true); };
  const closeFeedback = () => { setFeedback(false); setOpen(true); };

  useEffect(() => {
    if (!visible) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(true); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const item = 'flex min-h-12 w-full items-center gap-3 rounded-xl border-[3px] border-[#2c2757] bg-[#fffaf0] px-4 text-right text-base font-extrabold text-[#2c2757] shadow-[0_4px_0_#2c2757] transition active:translate-y-1 active:shadow-none focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-300';
  const label = playing ? 'إيقاف مؤقت وقائمة اللعبة' : 'قائمة اللعبة';

  return <>
    <button
      type="button"
      onClick={openMenu}
      aria-label={label}
      title={label}
      aria-haspopup="dialog"
      aria-expanded={open}
      className="fixed z-50 grid size-11 place-items-center rounded-xl border-[3px] border-[#2c2757] bg-gradient-to-b from-[#ffe48f] to-[#ffbf3f] text-[#2c2757] shadow-[0_4px_0_#2c2757] transition active:translate-y-1 active:shadow-none focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
      style={{ top: 'max(10px, env(safe-area-inset-top))', left: 'max(10px, env(safe-area-inset-left))' }}
    >
      {playing ? <Pause size={20} strokeWidth={3} /> : <Menu size={20} strokeWidth={3} />}
    </button>

    {visible && <div className="fixed inset-0 z-[130] grid place-items-center bg-[#05061a]/70 p-4 backdrop-blur-[2px]" dir="rtl" onClick={(event) => { if (event.target === event.currentTarget) close(true); }}>
      <div role="dialog" aria-modal="true" aria-label={pausedView ? 'اللعبة واقفة' : 'قائمة اللعبة'} className="w-full max-w-xs rounded-3xl border-[3px] border-[#2c2757] bg-gradient-to-b from-[#3a377a] to-[#24224f] p-5 shadow-[0_8px_0_#14133a,0_20px_40px_rgba(0,0,0,.5)]">
        <h2 className="mb-4 text-center text-2xl text-[#ffe48f] drop-shadow-[0_3px_0_rgba(0,0,0,.5)]" style={{ fontFamily: '"Lalezar","Almarai",sans-serif' }}>{pausedView ? 'اللعبة واقفة ⏸' : 'القائمة'}</h2>
        {confirmRestart ? <div className="space-y-3">
          <p className="text-center font-bold text-white">هتبدأ المحاولة من الأول. متأكد؟</p>
          <button type="button" ref={firstItem} className={`${item} justify-center bg-[#ff8a7a]`} onClick={() => { setOpen(false); setConfirmRestart(false); pausedByMenu.current = false; onRestart?.(); }}>أيوه، ابدأ من جديد</button>
          <button type="button" className={`${item} justify-center`} onClick={() => setConfirmRestart(false)}>لا، رجوع</button>
        </div> : <div className="space-y-3">
          <button type="button" ref={firstItem} className={`${item} justify-center bg-gradient-to-b from-[#7ef0a8] to-[#3fc47a]`} onClick={() => close(true)}><Play size={20} strokeWidth={3} />كمّل</button>
          {onToggleSound ? <button type="button" className={item} aria-pressed={Boolean(sound)} onClick={onToggleSound}>{sound ? <Volume2 size={20} /> : <VolumeX size={20} />}{sound ? 'الصوت: شغّال' : 'الصوت: مقفول'}</button>
            : canSettings && onSettings && <button type="button" className={item} onClick={() => { setOpen(false); pausedByMenu.current = false; onSettings(); }}><Settings size={20} />الإعدادات والصوت</button>}
          {onRestart && <button type="button" className={item} onClick={() => setConfirmRestart(true)}><RotateCcw size={20} />ابدأ من جديد</button>}
          <button type="button" className={item} onClick={() => { setOpen(false); pausedByMenu.current = false; onHome(); }}><House size={20} />الرئيسية</button>
          <button type="button" className={item} onClick={openFeedback}><MessageSquareText size={20} />ابعت رأيك</button>
        </div>}
      </div>
    </div>}
    {feedback && <div className="relative z-[140]"><FeedbackSheet onClose={closeFeedback} /></div>}
  </>;
}
