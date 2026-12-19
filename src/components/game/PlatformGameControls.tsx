import { useEffect, useRef, useState } from 'react';
import { Download, House, Menu, MessageSquareText, Pause, Play, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';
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
  /** A newer app version is waiting; offer it from the paused menu. */
  updatePending?: boolean;
  onUpdate?: () => void;
};

/**
 * One corner button for every game: ⏸ while playing (pauses first), ☰ otherwise.
 * The menu sits above each game's own pause layer, so games keep their pause/settings logic unchanged.
 * Look: the platform identity — charcoal panel, IMP maroon (#A61E25) primary and gold accents.
 */
export function PlatformGameControls({ onHome, onPause, onResume, onSettings, onRestart, canPause, canSettings = true, paused = false, sound, onToggleSound, updatePending = false, onUpdate }: Props) {
  const [open, setOpen] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const pausedByMenu = useRef(false);
  const firstItem = useRef<HTMLButtonElement>(null);
  const playing = canPause && Boolean(onPause);
  // A game that paused itself shows this same menu, never a second pause box.
  const visible = (open || paused) && !feedback;
  const pausedView = pausedByMenu.current || paused;

  useEffect(() => { if (visible) firstItem.current?.focus(); }, [visible, confirmRestart]);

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

  const focus = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#f3dc9b]';
  const item = `flex min-h-[52px] w-full items-center gap-3 rounded-2xl border border-white/15 bg-white/[.06] px-4 text-right text-base font-extrabold text-white transition hover:bg-white/[.11] active:translate-y-0.5 ${focus}`;
  const primary = `flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border border-[#ff6b72]/40 bg-gradient-to-b from-[#c22a32] to-[#A61E25] px-4 text-lg font-black text-white shadow-[0_5px_0_#5e0e12] transition active:translate-y-1 active:shadow-none ${focus}`;
  const icon = 'size-5 flex-none text-[#f3dc9b]';
  const label = playing ? 'إيقاف مؤقت وقائمة اللعبة' : 'قائمة اللعبة';

  return <>
    <button
      type="button"
      onClick={openMenu}
      aria-label={label}
      title={label}
      aria-haspopup="dialog"
      aria-expanded={open}
      className={`fixed z-50 grid size-11 place-items-center rounded-xl border-2 border-[#5e0e12] bg-gradient-to-b from-[#c22a32] to-[#8f1820] text-white shadow-[0_4px_0_#4a0a0e,0_6px_14px_rgba(0,0,0,.3)] transition active:translate-y-1 active:shadow-none ${focus}`}
      style={{ top: 'max(10px, env(safe-area-inset-top))', left: 'max(10px, env(safe-area-inset-left))' }}
    >
      {playing ? <Pause size={20} strokeWidth={3} /> : <Menu size={20} strokeWidth={3} />}
    </button>

    {visible && <div className="fixed inset-0 z-[130] grid place-items-center bg-[#0b0708]/75 p-4 backdrop-blur-[6px]" dir="rtl" onClick={(event) => { if (event.target === event.currentTarget) close(true); }}>
      <div role="dialog" aria-modal="true" aria-label={pausedView ? 'اللعبة واقفة' : 'قائمة اللعبة'} className="relative w-full max-w-[21rem] overflow-hidden rounded-[28px] border border-[#A61E25]/50 bg-gradient-to-b from-[#221618] to-[#0f0b0c] p-5 pt-6 shadow-[0_24px_60px_rgba(0,0,0,.6),inset_0_1px_0_rgba(255,255,255,.08)]" style={{ fontFamily: '"Cairo","Almarai",sans-serif' }}>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-[#A61E25] via-[#d9b25f] to-[#A61E25]" />
        <div aria-hidden className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl border border-[#d9b25f]/40 bg-[#A61E25]/20 text-[#f3dc9b]">{confirmRestart ? <RotateCcw size={26} /> : pausedView ? <Pause size={26} strokeWidth={2.6} /> : <Menu size={26} />}</div>
        <h2 className="mb-4 text-center text-2xl font-black text-white">{confirmRestart ? 'تبدأ من الأول؟' : pausedView ? 'اللعبة واقفة' : 'القائمة'}</h2>
        {confirmRestart ? <div className="space-y-3">
          <p className="text-center text-sm font-bold leading-7 text-white/75">تقدّم الجولة الحالية هيتمسح وهترجع لبداية اللعبة.</p>
          <button type="button" ref={firstItem} className={primary} onClick={() => { setOpen(false); setConfirmRestart(false); pausedByMenu.current = false; onRestart?.(); }}><RotateCcw size={20} />أيوه، ابدأ من جديد</button>
          <button type="button" className={`${item} justify-center`} onClick={() => setConfirmRestart(false)}>لا، رجوع</button>
        </div> : <div className="space-y-2.5">
          <button type="button" ref={firstItem} className={primary} onClick={() => close(true)}><Play size={20} fill="currentColor" />كمّل اللعب</button>
          {onToggleSound ? <button type="button" className={item} aria-pressed={Boolean(sound)} onClick={onToggleSound}>{sound ? <Volume2 className={icon} /> : <VolumeX className={icon} />}{sound ? 'الصوت: شغّال' : 'الصوت: مقفول'}</button>
            : canSettings && onSettings && <button type="button" className={item} onClick={() => { setOpen(false); pausedByMenu.current = false; onSettings(); }}><Settings className={icon} />الإعدادات والصوت</button>}
          {onRestart && <button type="button" className={item} onClick={() => setConfirmRestart(true)}><RotateCcw className={icon} />ابدأ اللعبة من جديد</button>}
          <button type="button" className={item} onClick={() => { setOpen(false); pausedByMenu.current = false; onHome(); }}><House className={icon} />العودة للألعاب</button>
          <button type="button" className={item} onClick={openFeedback}><MessageSquareText className={icon} />ابعت رأيك</button>
          {updatePending && onUpdate && <button type="button" className={`${item} min-h-11 justify-center text-sm text-[#f3dc9b]`} onClick={onUpdate}><Download className="size-4" />تحديث متاح — حدّث الآن</button>}
        </div>}
      </div>
    </div>}
    {feedback && <FeedbackSheet onClose={closeFeedback} />}
  </>;
}
