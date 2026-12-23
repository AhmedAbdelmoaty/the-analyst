import { Play, Check, Clock3, LockKeyhole, CircleHelp } from "lucide-react";
import { platformAudio } from "@/features/platform-audio/mixer";
import type { CatalogVideo } from "./catalog";
import type { VideoProgress } from "./progress";
import type { videoAccess } from "./access";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function VideoCard({ video, progress, access, onChoose }: { video: CatalogVideo; progress: VideoProgress | null; access: ReturnType<typeof videoAccess>; onChoose: () => void }) {
  const open = access.state === "allow", soon = access.state === "soon";
  const partial = open && progress && !progress.watched && progress.position > 5 ? progress : null;
  const status = open && progress?.watched ? <><Check aria-hidden /> اتشاف</> : partial ? <>كمّل من {clock(partial.position)}</> : "جديد";
  const action = access.action ? access.action : partial ? "كمّل المشاهدة" : progress?.watched ? "شوفه تاني" : "شوف الفيديو";
  return <button type="button" className="video-card" data-video={video.id} data-watched={(open && progress?.watched) || undefined} data-locked={soon || undefined} data-access={access.state} aria-label={`${action}: ${video.title}`}
    onPointerEnter={event => platformAudio.hover(event.pointerType)}
    onPointerDown={() => { platformAudio.unlock(); platformAudio.play(access.state === "deny" ? "locked" : "click"); }}
    onClick={onChoose}>
    <span className="video-card-art">
      <img src={video.posters.landscape} alt="" loading="lazy" draggable={false} />
      <span className="video-card-shade" aria-hidden />
      {open ? <span className="video-card-play" aria-hidden><Play /></span> : access.state !== "verify" && <span className="video-card-lock" aria-hidden><LockKeyhole /></span>}
      {access.label && <span className="game-access">{soon && <LockKeyhole size={13} />} {access.label}</span>}
      <span className="video-card-duration"><Clock3 aria-hidden />{video.duration}</span>
      {partial && <span className="video-card-progress" aria-hidden><i style={{ width: `${Math.min(100, (partial.position / partial.duration) * 100)}%` }} /></span>}
    </span>
    <span className="video-card-details">
      <span className="video-card-meta"><span>{video.category}</span><span className="video-card-status">{status}</span></span>
      <span className="video-card-title">{video.title}</span>
      <span className="video-card-action">{open ? <Play aria-hidden /> : access.state === "verify" ? <CircleHelp aria-hidden /> : !soon && <LockKeyhole aria-hidden />}{action}</span>
    </span>
  </button>;
}
