import type { ReactNode } from 'react';

type Props = {
  title: string;
  /** Blurred game art behind the bar. */
  cover?: string;
  /** 0–1 for a real progress bar; omit for an indeterminate one. */
  progress?: number;
  status?: string;
  /** Shown after a long wait, with a retry action when one exists. */
  slow?: boolean;
  onRetry?: () => void;
  /** Replaces the bar once loading is done (e.g. "كمّل من مكانك"). */
  action?: ReactNode;
  className?: string;
};

/** One loading look for every game: blurred cover, game title, IMP maroon→gold bar. */
export function GameLoadingScreen({ title, cover, progress, status, slow, onRetry, action, className = 'fixed inset-0 z-[200]' }: Props) {
  const pct = progress === undefined ? undefined : Math.max(0, Math.min(100, Math.round(progress * 100)));
  return <div className={`${className} grid place-items-center overflow-hidden bg-[#0b0708] p-6 text-center text-white`} dir="rtl" role="status" aria-live="polite" style={{ fontFamily: '"Cairo","Almarai",sans-serif' }}>
    {cover && <div aria-hidden="true" className="gf-load-cover absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${cover}")` }} />}
    <div aria-hidden="true" className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 45%, rgba(40,10,14,.45), rgba(11,7,8,.94) 72%)' }} />
    <div className="relative w-full max-w-xs">
      <p className="text-3xl font-black leading-tight drop-shadow-[0_4px_0_rgba(0,0,0,.6)]" style={{ fontFamily: '"Lalezar","Cairo",sans-serif' }}>{title}</p>
      {action ? <div className="mt-7">{action}</div> : <>
        <div className="gf-load-track mx-auto mt-7 h-3.5 w-full overflow-hidden rounded-full border-2 border-[#d9b25f]/50 bg-black/50" dir={pct === undefined ? "ltr" : "rtl"}>
          {pct === undefined
            ? <span className="gf-load-fill block h-full rounded-full" />
            : <span className="block h-full rounded-full bg-gradient-to-r from-[#A61E25] via-[#d9483f] to-[#d9b25f] shadow-[0_0_12px_#d9b25f80] transition-[width] duration-300" style={{ width: `${Math.max(4, pct)}%` }} />}
        </div>
        <p className="mt-3 text-sm font-bold text-white/85">{status ?? 'جاري تحميل اللعبة…'}{pct !== undefined && <span dir="ltr" className="ms-2 tabular-nums text-[#f3dc9b]">{pct}%</span>}</p>
      </>}
      {slow && !action && <><p className="mt-2 text-sm text-white/75">النت بطيء. لسه بنحاول.</p>
        {onRetry && <button type="button" className="mt-4 min-h-11 rounded-xl border border-[#ff6b72]/40 bg-gradient-to-b from-[#c22a32] to-[#A61E25] px-6 font-bold text-white shadow-[0_4px_0_#5e0e12] active:translate-y-1 active:shadow-none" onClick={onRetry}>أعد المحاولة</button>}</>}
    </div>
  </div>;
}
