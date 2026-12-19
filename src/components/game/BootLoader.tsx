import { useEffect, useRef, useState } from "react";
import { preloadAudio, preloadImage, runWithConcurrency, warmAudioUnlock } from "@/lib/assetPreloader";
import { SCREEN_ASSETS } from "@/lib/pf-case/asset-manifest";
import { GameLoadingScreen } from "@/components/game/GameLoadingScreen";
import bootCover from "@/assets/scenes/mansour-office-welcome-male.webp";

interface BootLoaderProps {
  children: React.ReactNode;
}

const CRITICAL_SCREENS = ["company-briefing", "travel", "velaro-street", "arrival"] as const;
const SECONDARY_SCREENS = [
  "incoming-call", "phone-call", "inquiry", "reflection",
  "framing", "email-send", "mansour-receives", "result",
] as const;

const collectAssets = (screens: readonly string[]) => {
  const images = new Set<string>();
  const audio = new Set<string>();
  screens.forEach((s) => {
    const group = SCREEN_ASSETS[s as keyof typeof SCREEN_ASSETS];
    if (!group) return;
    group.images.forEach((src) => images.add(src));
    group.audio.forEach((src) => audio.add(src));
  });
  return { images: [...images], audio: [...audio] };
};

const HARD_CAP_MS = 12000; // never block the player longer than this

export const BootLoader = ({ children }: BootLoaderProps) => {
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const onUnlock = () => warmAudioUnlock();
    window.addEventListener("pointerdown", onUnlock, { once: true });
    window.addEventListener("keydown", onUnlock, { once: true });

    let cancelled = false;
    const hardCap = window.setTimeout(() => {
      if (!cancelled) {
        setProgress(1);
        setReady(true);
      }
    }, HARD_CAP_MS);

    const run = async () => {
      const critical = collectAssets(CRITICAL_SCREENS);
      const secondary = collectAssets(SECONDARY_SCREENS);

      const criticalTasks = [
        ...critical.images.map((src) => () => preloadImage(src, 4000)),
        ...critical.audio.map((src) => () => preloadAudio(src, 3500)),
      ];

      const total = criticalTasks.length;
      await runWithConcurrency(criticalTasks, 6, (done) => {
        if (cancelled) return;
        setProgress(total === 0 ? 1 : Math.min(0.95, done / total));
      });

      if (cancelled) return;
      setProgress(1);
      setReady(true);

      // Background prefetch for the rest. It smooths later scenes without blocking the opening.
      const tail = [
        ...secondary.images.map((src) => () => preloadImage(src, 6000)),
        ...secondary.audio.map((src) => () => preloadAudio(src, 6000)),
      ];
      runWithConcurrency(tail, 4);
    };

    run();

    return () => {
      cancelled = true;
      window.clearTimeout(hardCap);
      window.removeEventListener("pointerdown", onUnlock);
      window.removeEventListener("keydown", onUnlock);
    };
  }, []);

  if (ready) return <>{children}</>;

  return <GameLoadingScreen title="اسأل صح" cover={bootCover} progress={progress} status="جاري تجهيز المشاهد والأصوات…" />;
};
