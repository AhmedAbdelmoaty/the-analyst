import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import PlayerAuth from '@/pages/PlayerAuth';
import analystLockup from '@/assets/brand/the-analyst-lockup.png';
import { Button } from '@/components/ui/button';
import { LandingContext } from './LandingContext';
import { type CatalogGame } from '@/features/discovery/catalog';
import GameShowcase from '@/features/platform-shell/GameShowcase';
import { SoundToggle } from '@/features/platform-audio/AudioControls';
import '@/features/platform-shell/platform.css';
import { takeAdminReturn } from '@/features/admin/returnPath';
import AdminLink from '@/features/platform-shell/AdminLink';
import { journeyDestination, onboardingStage, selectedGame, selectGame } from '@/features/discovery/journey';
import { destinationForPlan, readPlanIntent, takePlanIntent } from '@/features/subscription/planIntent';
import '@/styles/discovery.css';
import { onboardingFor } from '@/features/discovery/onboarding';

export default function Landing() {
  const { user, loading, isProfileComplete } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const authArea = useRef<HTMLElement>(null);
  const [choice, setChoice] = useState(() => selectedGame());
  const [highlight, setHighlight] = useState(false);
  const [arrivedSignedOut, setArrivedSignedOut] = useState<boolean | null>(null);
  const redirected = useRef(false);
  useEffect(() => { if (!loading && arrivedSignedOut === null) setArrivedSignedOut(!user); }, [loading, user, arrivedSignedOut]);
  useEffect(() => {
    if (loading || !user || arrivedSignedOut === null || redirected.current) return;
    if (arrivedSignedOut || selectedGame() || readPlanIntent() || onboardingStage() === 'plans' || onboardingFor(user.id)?.stage === 'plans') {
      redirected.current = true;
      const adminReturn = arrivedSignedOut ? takeAdminReturn() : null;
      if (adminReturn) { navigate(adminReturn, { replace: true }); return; }
      const fallback = destinationForPlan(isProfileComplete ? takePlanIntent() : readPlanIntent(), isProfileComplete);
      navigate(onboardingFor(user.id)?.stage === 'plans' ? '/plans' : journeyDestination(isProfileComplete, fallback), { replace: true });
    }
  }, [loading, user, arrivedSignedOut, isProfileComplete, navigate]);
  useEffect(() => {
    if (location.pathname !== '/' || location.hash === '#account') authArea.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }, [location.pathname, location.hash]);
  useEffect(() => { if (!highlight) return; const timer = setTimeout(() => setHighlight(false), 1600); return () => clearTimeout(timer); }, [highlight]);
  const scrollAuth = () => {
    authArea.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    setHighlight(true);
  };
  const choose = (game: CatalogGame) => {
    selectGame(game.id); setChoice(game);
    if (!loading && user) navigate(journeyDestination(isProfileComplete));
    else scrollAuth();
  };
  return <div dir="rtl" className="auth-theme discovery platform min-h-[100dvh] text-foreground">
    <header className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-8">
      <Link to="/" aria-label="The Analyst"><img src={analystLockup} alt="The Analyst" className="h-9 sm:h-12 w-auto object-contain" /></Link>
      <nav className="flex items-center gap-2 sm:gap-4" aria-label="القائمة الرئيسية">
        <SoundToggle /><a href="#games" className="hidden sm:inline text-sm font-bold">الألعاب</a><Link to="/plans" className="hidden sm:inline text-sm font-bold">الخطط</Link>
        <AdminLink className="inline-flex min-h-9 sm:min-h-10 items-center gap-1.5 rounded-md bg-primary px-3 sm:px-4 text-xs sm:text-sm font-bold text-primary-foreground" />
        <Button className="min-h-9 sm:min-h-10 border-primary px-3 sm:px-4 text-xs sm:text-sm font-bold text-primary" onClick={() => user ? navigate('/app') : (navigate('/login', { replace: true }), scrollAuth())}>{user ? 'ألعابي' : 'تسجيل الدخول'}</Button>
      </nav>
    </header>
    <section className="discovery-hero" aria-labelledby="landing-title">
      <div className="discovery-hero-inner mx-auto grid w-full max-w-7xl items-center gap-7 px-4 py-5 sm:px-8 sm:py-10 lg:grid-cols-[1.1fr_.9fr] lg:gap-12">
        <div className="discovery-hero-primary">
          <h1 id="landing-title" className="max-w-3xl text-4xl font-bold leading-tight sm:text-5xl lg:text-[3.4rem]">متعة اللعب، وقيمة التعلّم.</h1>
          <p className="mt-4 max-w-2xl text-base leading-8 sm:text-lg">تعلّم مهارات التحليل بالألعاب، من خلال تجارب تفاعلية تمنحك مساحة للاستكشاف وتجربة اختياراتك والتعلّم منها. تجربة تجمع بين متعة اللعب وممارسة التفكير التحليلي.</p>
          <Button className="mt-5 min-h-11 border-primary bg-primary px-5 font-bold text-primary-foreground hover:bg-primary/90" onClick={() => document.getElementById('games')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}>اكتشف الألعاب <ArrowLeft className="h-4 w-4" /></Button>
        </div>
        <div className="discovery-hero-secondary hidden sm:block">
          <h2 className="text-xl font-bold leading-relaxed sm:text-2xl">درّب طريقة تفكيرك… بتجربة تفاعلية.</h2>
          <p className="mt-2 text-sm leading-7 sm:text-base sm:leading-8">استكشف مواقف وتحديات تدعوك إلى طرح أسئلة أفضل، وفحص الأدلة، ومراجعة افتراضاتك قبل الوصول إلى القرار.</p>
        </div>
      </div>
    </section>
    <section id="games" className="mx-auto max-w-7xl px-5 py-7 sm:px-8 sm:py-9" aria-labelledby="games-heading">
      <div className="border-b border-border pb-4">
        <h2 id="games-heading" className="text-2xl font-bold sm:text-3xl">اختار مغامرتك</h2>
        <p className="mt-1 text-sm leading-7 text-muted-foreground">استكشف تجارب تفاعلية مختلفة، واختار الحكاية اللي تحب تبدأ بيها.</p>
      </div>
      <GameShowcase onChoose={choose} />
    </section>
    <section ref={authArea} id="account" data-highlight={highlight} className="discovery-auth border-y border-border bg-card" aria-labelledby="account-heading">
      <div className="mx-auto grid max-w-6xl items-center gap-5 px-5 py-7 sm:px-8 sm:py-8 lg:grid-cols-[1fr_430px] lg:gap-12">
        <div><p className="text-sm font-bold text-primary">مغامرتك تبدأ هنا</p><h2 id="account-heading" className="mt-2 text-2xl font-bold leading-relaxed sm:text-3xl">{choice ? `جاهز تبدأ «${choice.title}»؟` : 'حساب واحد، وتجارب متنوعة.'}</h2><p role="status" className="mt-3 text-base leading-8 text-muted-foreground">{choice ? `سجّل حسابك علشان تبدأ مغامرة ${choice.title}. عندك حساب؟ سجّل دخولك وكمّل من هنا.` : 'اعمل حسابك، اختار شخصيتك، وابدأ تكتشف. عندك حساب؟ مغامراتك مستنياك.'}</p></div>
        <div className="flex min-w-0 justify-center">{loading || arrivedSignedOut === null || (user && arrivedSignedOut) ? <p role="status">جاري التحميل...</p> : user ? <div className="w-full border-t border-border py-8"><h3 className="text-2xl font-bold">أهلاً بيك من جديد</h3><Button className="mt-5 min-h-12 bg-primary px-6 text-primary-foreground" onClick={() => navigate('/app')}>متابعة اللعب <ArrowLeft className="h-4 w-4" /></Button></div> : <LandingContext.Provider value={true}><PlayerAuth /></LandingContext.Provider>}</div>
      </div>
    </section>
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-6xl px-5 py-7 sm:px-8">
        <div className="flex flex-col items-center gap-5 md:flex-row md:justify-between">
          <Link to="/" aria-label="The Analyst" className="shrink-0"><img src={analystLockup} alt="The Analyst" className="h-11 w-auto" /></Link>
          <nav aria-label="روابط المنصة" className="flex flex-wrap items-center justify-center gap-x-6 text-sm font-semibold text-muted-foreground">
            <Link to="/plans" className="inline-flex min-h-11 items-center hover:text-primary">الخطط والاشتراكات</Link>
            <Link to="/privacy" className="inline-flex min-h-11 items-center hover:text-primary">سياسة الخصوصية</Link>
            <Link to="/terms" className="inline-flex min-h-11 items-center hover:text-primary">الشروط والأحكام</Link>
          </nav>
          <div dir="ltr" className="flex shrink-0 items-center gap-2"><span className="text-xs text-muted-foreground">An experience by</span><img src="/imp-footer-logo.png" alt="IMP — Institute of Management Professionals" className="h-9 w-auto" /></div>
        </div>
        <p className="mt-5 border-t border-border/70 pt-5 text-center text-xs text-muted-foreground">جميع الحقوق محفوظة © {new Date().getFullYear()} The Analyst</p>
      </div>
    </footer>
  </div>;
}
