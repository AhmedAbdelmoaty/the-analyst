import { isGameComingSoon } from "@/features/discovery/availability";
import { toast } from 'sonner';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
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
import { VIDEO_CATALOG, type CatalogVideo } from '@/features/videos/catalog';
import { videoAccess } from '@/features/videos/access';
import { getVideoProgress } from '@/features/videos/progress';
import VideoCard from '@/features/videos/VideoCard';
import VideoPlayer from '@/features/videos/VideoPlayer';
import '@/features/videos/videos.css';

type HubTab = 'all' | 'games' | 'videos';
/** Waits between silent re-checks while the server has not confirmed what this account may open. */
const ACCESS_RETRY_MS = [3000, 10000, 30000];

export default function Games() {
  const { user, profile, updateProfile, isAdmin } = useAuth();
  const { snapshot, refresh } = useGameAccess();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [playing, setPlaying] = useState<CatalogVideo | null>(null);
  const [, rerender] = useState(0);
  useEffect(() => {
    const update = () => rerender(value => value + 1);
    window.addEventListener('focus', update); window.addEventListener('storage', update); window.addEventListener('ta-video-progress', update);
    return () => { window.removeEventListener('focus', update); window.removeEventListener('storage', update); window.removeEventListener('ta-video-progress', update); };
  }, []);
  const accessTries = useRef(0);
  const accessUnknown = snapshot?.enforcement === null;
  useEffect(() => {
    if (!accessUnknown) { accessTries.current = 0; return; }
    const retry = () => void refresh();
    const wait = ACCESS_RETRY_MS[accessTries.current];
    const timer = wait === undefined ? 0 : window.setTimeout(() => { accessTries.current++; retry(); }, wait);
    window.addEventListener('online', retry); window.addEventListener('focus', retry);
    return () => { window.clearTimeout(timer); window.removeEventListener('online', retry); window.removeEventListener('focus', retry); };
  }, [accessUnknown, snapshot, refresh]);
  if (user && onboardingFor(user.id)?.stage === 'plans') return <Navigate to="/plans" replace />;
  const continuation = user && finishOnboarding(user.id);
  if (continuation && continuation !== '/app') return <Navigate to={continuation} replace />;
  if (selectedGame()) return <Navigate to={journeyDestination(true)} replace />;
  const progress = Object.fromEntries(GAME_CATALOG.map(game => [game.id, user ? getGameProgress(game.id, user.id) : { status: 'new' as const }]));
  const requested = params.get('tab');
  const tab: HubTab = requested === 'games' || requested === 'videos' ? requested : 'all';
  const chooseTab = (next: HubTab) => setParams(next === 'all' ? {} : { tab: next }, { replace: true });
  const openGame = (game: typeof GAME_CATALOG[number]) => {
    if (!isAdmin && cardAccess(game, progress[game.id], snapshot).decision === 'deny') { selectGame(game.id); navigate('/plans'); }
    else navigate(`${game.route}${progress[game.id].status === 'completed' ? '?showResult=1' : ''}`, { state: FROM_HUB });
  };
  const openVideo = (video: CatalogVideo) => {
    const { state } = videoAccess(video, isAdmin, snapshot);
    if (state === 'soon') toast("Coming Soon — قريباً جداً 🔒");
    else if (state === 'deny') navigate('/plans');
    else if (state === 'verify') { void refresh(); toast('بنتحقق من اشتراكك… جرّب تاني بعد لحظات'); }
    else setPlaying(video);
  };
  const videoCards = VIDEO_CATALOG.map(video => <VideoCard key={video.id} video={video} access={videoAccess(video, isAdmin, snapshot)} progress={getVideoProgress(user?.id, video.id)} onChoose={() => openVideo(video)} />);
  const videosHeading = <div className="hub-section-head"><div><p className="platform-kicker">فيديوهات قصيرة</p><h2>اتعلم في دقيقة</h2></div></div>;
  return <div className="platform hub-world" dir="rtl"><div className="platform-container">
    <PlatformHeader><AdminLink className="platform-button primary" /><Link className="platform-button hub-plans-link" to="/plans">الخطط</Link><PlayerCenter snapshot={snapshot} /></PlatformHeader>
    <main>
      {tab === 'videos'
        ? <div className="hub-intro platform-heading"><div><p className="platform-kicker">فيديوهاتك</p><h1>اتعلم في دقيقة</h1></div></div>
        : <div className="hub-intro platform-heading"><div><p className="platform-kicker">مغامراتك</p><h1>اختار مغامرتك</h1></div><span className="hub-library-label">{GAME_CATALOG.length} مغامرات تحليلية تستحق التجربة<ArrowLeft /></span></div>}
      <div className="hub-tabs" role="tablist" aria-label="اعرض">
        {([['all', 'الكل'], ['games', 'الألعاب'], ['videos', 'الفيديوهات']] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className="hub-tab" onClick={() => chooseTab(id)}>{label}</button>)}
      </div>
      {tab !== 'videos' && <div className="hub-grid">{GAME_CATALOG.map(game => isGameComingSoon(game, isAdmin) ? <GameCoverCard key={game.id} game={game} progress={progress[game.id]} snapshot={snapshot} onChoose={() => toast("Coming Soon — قريباً جداً 🔒")} /> : <GameCoverCard key={game.id} game={game} progress={progress[game.id]} snapshot={snapshot} onChoose={() => openGame(game)} />)}</div>}
      {tab === 'all' && <section className="hub-videos" aria-label="فيديوهات قصيرة">{videosHeading}<div className="video-rail">{videoCards}</div></section>}
      {tab === 'videos' && <section className="hub-videos is-library" aria-label="الفيديوهات"><div className="video-grid">{videoCards}</div></section>}
      {playing && <VideoPlayer video={playing} userId={user?.id} onClose={() => setPlaying(null)} />}
    </main>
  </div></div>;
}
