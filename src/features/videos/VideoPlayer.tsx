import { useCallback, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, RotateCcw } from "lucide-react";
import { platformAudio } from "@/features/platform-audio/mixer";
import type { CatalogVideo, VideoOrientation, VideoQuality } from "./catalog";
import { preferredOrientation, preferredQuality, videoUrl } from "./sources";
import { getVideoProgress, resumeAt, saveVideoProgress } from "./progress";
import { startVideoView } from "./tracking";

type Phase = "loading" | "playing" | "ended" | "unavailable" | "offline";

/** Full-screen lesson player: picks the cut for the screen, resumes where the viewer stopped, and returns to the cover with a replay button at the end. */
export default function VideoPlayer({ video, userId, onClose }: {
  video: CatalogVideo; userId?: string; onClose: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [orientation, setOrientation] = useState<VideoOrientation>(preferredOrientation);
  const [quality, setQuality] = useState<VideoQuality>(preferredQuality);
  const [src, setSrc] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const startAt = useRef(resumeAt(getVideoProgress(userId, video.id)));
  const view = useRef(startVideoView(video.id));
  const started = useRef(false);
  const stall = useRef<number>(0);

  const remember = useCallback(() => {
    const el = ref.current;
    if (el && el.duration) saveVideoProgress(userId, video.id, el.currentTime, el.duration);
  }, [userId, video.id]);

  // Hub music steps aside while a video plays.
  useEffect(() => { platformAudio.setContext(null); return () => platformAudio.setContext("hub"); }, []);

  // Switching cut or quality keeps the current position.
  useEffect(() => {
    let live = true;
    const el = ref.current;
    if (el && el.currentTime > 0) startAt.current = el.currentTime;
    setPhase(p => (p === "ended" ? p : "loading"));
    void videoUrl(video, orientation, quality).then(url => {
      if (!live) return;
      if (url) setSrc(url); else setPhase(navigator.onLine ? "unavailable" : "offline");
    });
    return () => { live = false; };
  }, [video, orientation, quality]);

  // Turning the phone swaps to the matching cut.
  useEffect(() => {
    const query = window.matchMedia("(orientation: portrait) and (max-width: 820px)");
    const change = () => setOrientation(preferredOrientation());
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);

  useEffect(() => () => { window.clearTimeout(stall.current); remember(); }, [remember]);

  const onLoaded = () => {
    const el = ref.current;
    if (!el) return;
    if (phase === "ended") el.currentTime = Math.max(0, el.duration - .1);
    else if (startAt.current > 0 && startAt.current < el.duration - 1) el.currentTime = startAt.current;
    if (!started.current) { started.current = true; view.current.start(); }
    if (phase !== "ended") void el.play().catch(() => { /* the viewer can press play */ });
  };
  // A long stall on Full HD steps down to the lighter version at the same position.
  const onWaiting = () => {
    window.clearTimeout(stall.current);
    if (quality === "1080") stall.current = window.setTimeout(() => setQuality("720"), 4000);
  };
  const onPlaying = () => { window.clearTimeout(stall.current); setPhase("playing"); };
  const onTime = () => {
    const el = ref.current;
    if (!el || !el.duration) return;
    view.current.progress(el.currentTime, el.duration);
    if (Math.floor(el.currentTime) % 5 === 0) remember();
  };
  // Dragging back from the end is watching again, so the replay button steps aside.
  const onSeeking = () => {
    const el = ref.current;
    if (el && el.currentTime < el.duration - .5) setPhase(p => (p === "ended" ? "playing" : p));
  };
  const onEnded = () => {
    const el = ref.current;
    window.clearTimeout(stall.current);
    if (el) { saveVideoProgress(userId, video.id, el.duration, el.duration); view.current.progress(el.duration, el.duration); }
    setPhase("ended");
  };
  const onError = () => {
    if (!navigator.onLine) { setPhase("offline"); return; }
    if (quality === "1080") setQuality("720"); else setPhase("offline");
  };
  const replay = () => {
    const el = ref.current;
    if (!el) return;
    startAt.current = 0; el.currentTime = 0; setPhase("playing"); void el.play().catch(() => {});
  };
  const retry = () => { setPhase("loading"); setSrc(null); setQuality("720"); setOrientation(preferredOrientation()); };

  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="vp-overlay" />
      <Dialog.Content className="vp" data-orientation={orientation} dir="rtl" aria-describedby={undefined} onContextMenu={e => e.preventDefault()}>
        <div className="vp-backdrop" aria-hidden style={{ backgroundImage: `url(${video.posters[orientation]})` }} />
        <header className="vp-top">
          <Dialog.Title className="vp-title">{video.title}</Dialog.Title>
          <Dialog.Close className="vp-close" aria-label="إغلاق الفيديو"><X /></Dialog.Close>
        </header>
        <div className="vp-stage">
          {src && <video ref={ref} key={src} className="vp-video" src={src} poster={video.posters[orientation]} controls playsInline preload="auto"
            controlsList="nodownload" disablePictureInPicture
            onLoadedMetadata={onLoaded} onWaiting={onWaiting} onPlaying={onPlaying} onTimeUpdate={onTime} onPause={remember} onSeeking={onSeeking} onEnded={onEnded} onError={onError} />}
          {phase === "loading" && <div className="vp-loading" role="status"><span className="vp-spinner" aria-hidden />جاري التحميل…</div>}
          {(phase === "offline" || phase === "unavailable") && <div className="vp-message" role="alert">
            <b>{phase === "offline" ? "النت عندك ضعيف أو فاصل" : "الفيديو ده مش متاح دلوقتي"}</b>
            {phase === "offline" && <button type="button" className="vp-btn primary" onClick={retry}><RotateCcw aria-hidden />حاول تاني</button>}
          </div>}
          {phase === "ended" && <button type="button" className="vp-end" onClick={replay} aria-label="إعادة الفيديو">
            <img src={video.posters[orientation]} alt="" draggable={false} /><span className="vp-replay" aria-hidden><RotateCcw /></span>
          </button>}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
