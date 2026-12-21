import { isGameComingSoon } from "@/features/discovery/availability";
import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FROM_HUB } from '@/lib/useGamePlatformExit';
import { ArrowLeft, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { GAME_CATALOG } from '@/features/discovery/catalog';
import { getGameProgress } from '@/features/discovery/progress';
import { selectedGame, journeyDestination, selectGame } from '@/features/discovery/journey';
import { onboardingFor, finishOnboarding } from '@/features/discovery/onboarding';
import { useGameAccess } from '@/features/entitlement/useGameAccess';
import PlatformHeader from '@/features/platform-shell/PlatformHeader';
import AdminLink from '@/features/platform-shell/AdminLink';
import GameCoverCard from '@/features/platform-shell/GameCoverCard';
import PlayerCenter from '@/features/platform-shell/PlayerCenter';
import { cardAccess } from '@/features/platform-shell/accessPresentation';

export default function Games() {
  const { user, profile, updateProfile, isAdmin } = useAuth();
  const { snapshot, refresh } = useGameAccess();
  const navigate = useNavigate();
  const [, rerender] = useState(0);
  useEffect(() => {
    const update = () => rerender(value => value + 1);
    window.addEventListener('focus', update); window.addEventListener('storage', update);
    return () => { window.removeEventListener('focus', update); window.removeEventListener('storage', update); };
  }, []);
  if (user && onboardingFor(user.id)?.stage === 'plans') return <Navigate to="/plans" replace />;
  const continuation = user && finishOnboarding(user.id);
  if (continuation && continuation !== '/app') return <Navigate to={continuation} replace />;
  if (selectedGame()) return <Navigate to={journeyDestination(true)} replace />;
  const progress = Object.fromEntries(GAME_CATALOG.map(game => [game.id, user ? getGameProgress(game.id, user.id) : { status: 'new' as const }]));
  return <div className="platform hub-world" dir="rtl"><div className="platform-container">
    <PlatformHeader><AdminLink className="platform-button primary" /><Link className="platform-button hub-plans-link" to="/plans">الخطط</Link><PlayerCenter snapshot={snapshot} /></PlatformHeader>
    <main>
      <div className="hub-intro platform-heading"><div><p className="platform-kicker">مغامراتك</p><h1>اختار مغامرتك</h1></div><span className="hub-library-label">{GAME_CATALOG.length} مغامرات تحليلية تستحق التجربة<ArrowLeft /></span></div>
      <div className="hub-grid">{GAME_CATALOG.map(game => isGameComingSoon(game, isAdmin) ? <GameCoverCard key={game.id} game={game} progress={progress[game.id]} snapshot={snapshot} onChoose={() => toast("Coming Soon — قريباً جداً 🔒")} /> : <GameCoverCard key={game.id} game={game} progress={progress[game.id]} snapshot={snapshot} onChoose={() => {
        if (!isAdmin && cardAccess(game, progress[game.id], snapshot).decision === 'deny') { selectGame(game.id); navigate('/plans'); }
        else navigate(`${game.route}${progress[game.id].status === 'completed' ? '?showResult=1' : ''}`, { state: FROM_HUB });
      }} />)}</div>
      {snapshot?.enforcement === null && <footer className="hub-footer"><button className="platform-button" onClick={() => void refresh()}>إعادة التحقق من الوصول</button></footer>}
    </main>
  </div></div>;
}
