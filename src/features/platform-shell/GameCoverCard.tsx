import { isGameComingSoon } from "@/features/discovery/availability";
import { useRatingSummary } from '@/features/feedback/GameFeedback';
import { ArrowLeft, Play, LockKeyhole, CircleHelp } from 'lucide-react';
import type { CatalogGame } from '@/features/discovery/catalog';
import type { GameProgress } from '@/features/discovery/progress';
import type { GameAccessSnapshot } from '@/features/entitlement/useGameAccess';
import { cardAccess } from './accessPresentation';
import { platformAudio } from '@/features/platform-audio/mixer';
import { useAuth } from '@/contexts/AuthContext';

const statusLabels = { new: 'جديدة', 'in-progress': 'قيد اللعب', completed: 'وصلت للنهاية' };
export default function GameCoverCard({ game, progress = { status: 'new' }, snapshot = null, teaser = false, onChoose }: {
  game: CatalogGame; progress?: GameProgress; snapshot?: GameAccessSnapshot | null; teaser?: boolean; onChoose: () => void;
}) {
  const { isAdmin } = useAuth();
  const access = cardAccess(game, progress, isAdmin ? { enforcement: false, entitled: true, expiresAt: null } : snapshot);
  const rating = useRatingSummary()[game.id];
  const locked = isGameComingSoon(game, isAdmin);
  const action = locked ? 'Coming Soon' : teaser ? 'اكتشف المغامرة' : access.action;
  // Free games carry no price badge on their cover; locked and annual games keep theirs.
  const badge = locked ? <><LockKeyhole size={13} /> Coming Soon</> : game.tier === 'free' ? null : teaser ? 'الخطة السنوية' : access.label;
  return <button type="button" className="game-cover-card" data-locked={locked || undefined} data-game={game.id} data-status={progress.status} data-access={access.decision} aria-label={`${action}: ${game.title}`} onPointerEnter={event => platformAudio.hover(event.pointerType)} onPointerMove={event => {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches || platformAudio.snapshot().reducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--card-tilt-x', `${((event.clientY - rect.top) / rect.height - .5) * -5}deg`);
    event.currentTarget.style.setProperty('--card-tilt-y', `${((event.clientX - rect.left) / rect.width - .5) * 5}deg`);
  }} onPointerLeave={event => { event.currentTarget.style.removeProperty('--card-tilt-x'); event.currentTarget.style.removeProperty('--card-tilt-y'); }} onFocus={() => platformAudio.play('hover')} onPointerDown={() => { platformAudio.unlock(); platformAudio.play(teaser ? 'click' : access.decision === 'deny' ? 'locked' : 'launch'); }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { platformAudio.unlock(); platformAudio.play('click'); } }} onClick={onChoose}>
    <span className="game-cover-art"><img src={game.cover} alt="" loading="lazy" draggable={false} /><span className="game-cover-sheen" />{locked && <span className="soon-ribbon" aria-hidden><LockKeyhole /></span>}
      {badge && <span className="game-access">{badge}</span>}
      <span className="game-cover-title">{game.title}</span>
    </span>
    <span className="game-cover-details"><span className="game-cover-meta"><span>{game.category}</span>{rating && rating.total >= 3 && <span className="game-rating-badge">★ {rating.avg.toFixed(1)}</span>}{!teaser && <span className="game-status">{statusLabels[progress.status]}</span>}</span>
      <span className="game-cover-bottom"><span className="game-cover-action">{!locked && !teaser && (access.decision === 'deny' ? <LockKeyhole /> : access.decision === 'verify' ? <CircleHelp /> : <Play />)}{action}<ArrowLeft /></span>
      {!teaser && progress.hint && <span className="game-hint">{progress.hint}</span>}</span>
    </span>
  </button>;
}
