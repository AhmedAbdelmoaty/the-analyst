import { ArrowLeft, CircleHelp, LockKeyhole, Play } from "lucide-react";
import { platformAudio } from "@/features/platform-audio/mixer";
import { coverTilt } from "@/features/platform-shell/coverTilt";
import type { CatalogVideo } from "./catalog";
import type { VideoProgress } from "./progress";
import type { videoAccess } from "./access";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** A game cover (same classes, so both always match) told apart by a gold frame and a gold play-time chip. */
export default function VideoCard({ video, progress, access, onChoose }: { video: CatalogVideo; progress: VideoProgress | null; access: ReturnType<typeof videoAccess>; onChoose: () => void }) {
  const open = access.state === "allow", soon = access.state === "soon";
  const watched = open && !!progress?.watched;
  const partial = open && progress && !progress.watched && progress.position > 5 ? progress : null;
  const status = watched ? "اتشاف" : partial ? `كمّل من ${clock(partial.position)}` : "جديد";
  const action = access.action ? access.action : partial ? "كمّل المشاهدة" : watched ? "شوفه تاني" : "شوف الفيديو";
  return <button type="button" className="game-cover-card video-cover-card" data-video={video.id} data-locked={soon || undefined} data-access={access.state} aria-label={`${action}: ${video.title}، فيديو ${video.duration}`}
    onPointerEnter={event => platformAudio.hover(event.pointerType)} {...coverTilt} onFocus={() => platformAudio.play("hover")}
    onPointerDown={() => { platformAudio.unlock(); platformAudio.play(access.state === "deny" ? "locked" : "click"); }}
    onClick={onChoose}>
    <span className="game-cover-art"><img src={video.posters.landscape} alt="" loading="lazy" draggable={false} /><span className="game-cover-sheen" />{soon && <span className="soon-ribbon" aria-hidden><LockKeyhole /></span>}
      {access.label && <span className="game-access">{soon && <LockKeyhole size={13} />} {access.label}</span>}
      <span className="video-chip" aria-hidden><Play />{video.duration}</span>
      <span className="game-cover-title">{video.cardTitle}</span>
    </span>
    <span className="game-cover-details"><span className="game-cover-meta"><span>{video.category}</span><span className="game-status">{status}</span></span>
      <span className="game-cover-bottom"><span className="game-cover-action">{!soon && (access.state === "deny" ? <LockKeyhole /> : access.state === "verify" ? <CircleHelp /> : <Play />)}{action}<ArrowLeft /></span></span>
    </span>
  </button>;
}
