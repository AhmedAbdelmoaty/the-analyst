import { useEffect, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { CINE, CINE_AIR, CINE_FACES, cineCut, preload, type CineCut, type CineKey, type Speaking } from "./cinematic";

const EASE = [.22, 1, .36, 1] as const;
const LAYER: Variants = {
  enter: (cut: CineCut) => cut === "push" ? { opacity: 0, scale: 1.14, x: 0 } : cut === "whip" ? { opacity: 0, scale: 1.05, x: "34%" } : { opacity: 0, scale: 1, x: 0 },
  shown: (cut: CineCut) => ({ opacity: 1, scale: 1, x: 0, transition: { duration: cut === "whip" ? .42 : cut === "push" ? .75 : .5, ease: EASE } }),
  // The outgoing picture stays underneath until the new one covers it, so no frame is ever empty.
  exit: (cut: CineCut) => cut === "push" ? { scale: 1.3, opacity: 0, transition: { duration: .7, ease: EASE, opacity: { delay: .55, duration: .15 } } }
    : cut === "whip" ? { x: "-34%", opacity: 0, transition: { duration: .42, ease: EASE, opacity: { delay: .3, duration: .12 } } }
    : { opacity: 0, transition: { delay: .5, duration: .01 } },
};

/** Scale and shift that bring a face towards the upper middle without ever showing the picture's edge. */
function lean(face: readonly [number, number] | undefined, beat: number): CSSProperties | undefined {
  if (!face) return undefined;
  const scale = 1.11 + Math.min(beat, 3) * .015;
  const room = (scale - 1) / (2 * scale) * 100;
  const shift = (at: number, target: number) => Math.max(-1, Math.min(1, (target - at) / 26)) * room;
  return { transform: `scale(${scale}) translate3d(${shift(face[0], 50).toFixed(2)}%,${shift(face[1], 36).toFixed(2)}%,0)` };
}

/** Layered scene: keeps the current art visible until the next one is decoded, then hands over with the cut that fits the move. */
export function CinematicScene({ k, speaking = null, beat = 0 }: { k: CineKey; speaking?: Speaking | null; beat?: number }) {
  const [{ shown, cut }, setScene] = useState<{ shown: CineKey; cut: CineCut }>({ shown: k, cut: "dissolve" });
  const reduce = useReducedMotion();
  useEffect(() => {
    let live = true;
    void preload(CINE[k].src).then(() => {
      if (live) setScene(previous => previous.shown === k ? previous : { shown: k, cut: reduce ? "dissolve" : cineCut(previous.shown, k) });
    });
    return () => { live = false; };
  }, [k, reduce]);
  const s = CINE[shown];
  const air = CINE_AIR[shown];
  const face = speaking ? CINE_FACES[shown]?.[speaking] : undefined;
  return <div className="g-cine" aria-hidden>
    <AnimatePresence initial={false} custom={cut}>
      <motion.div key={shown} custom={cut} variants={LAYER} initial="enter" animate="shown" exit="exit" className={`g-cine-layer preset-${s.preset} shot-${shown}`}>
        <img className="g-cine-amb" src={s.src} alt="" />
        <div className="g-cine-frame">
          <div className="g-cine-rig">
            <div className="g-cine-focus" style={reduce ? undefined : lean(face, beat)}>
              {shown === "driving" ? <DriveArt src={s.src} /> : <img className="g-cine-img" src={s.src} alt="" style={{ objectPosition: face ? `${face[0] > 60 ? 100 : face[0] < 40 ? 0 : 50}% 50%` : s.focus, transformOrigin: s.focus }} />}
            </div>
          </div>
          {!reduce && air && <div className={`g-cine-air air-${air}`}>{Array.from({ length: air === "street" ? 6 : 9 }, (_, i) => <i key={i} style={{ "--x": `${(i * 41 + 9) % 100}%`, "--y": `${(i * 29 + 12) % 62}%`, "--t": `${9 + (i * 5) % 8}s`, "--d": `${-(i * 3.1) % 14}s` } as CSSProperties} />)}</div>}
          {!reduce && shown === "parkingProgress" && <div className="g-whistle"><i /><i /><b>تيييت!</b></div>}
        </div>
        <div className="g-cine-scrim" />
        {(s.preset === "victory" || s.preset === "failure" || s.preset === "timeout") && <div className={`g-cine-fx fx-${s.preset}`} />}
      </motion.div>
    </AnimatePresence>
    {cut === "dip" && !reduce && <div key={shown} className="g-cine-location-cut" />}
  </div>;
}

const ART_W = 941, ART_H = 1672;
// The windscreen in the driving picture: around the driver's hair and glasses, under the mirror, above the wheel and dashboard.
const WINDSCREEN = "M246 350 370 337 480 329 560 327 624 338 638 368 628 420 627 490 648 507 800 517 941 507 941 806 700 806 586 807 540 783 490 769 430 764 360 771 300 790 262 806 235 806 206 762 193 722 197 660 206 637 236 632 256 600 264 540 262 517 216 510 208 470 207 400Z";

/** One picture, two layers: the street grows towards the windscreen while the cabin rides over the road. */
function DriveArt({ src }: { src: string }) {
  return <svg className="g-drive-art" viewBox={`0 0 ${ART_W} ${ART_H}`} preserveAspectRatio="xMidYMid slice">
    <defs>
      <clipPath id="te-cabin"><path clipRule="evenodd" d={`M-60 -60H${ART_W + 60}V${ART_H + 60}H-60Z${WINDSCREEN}`} /></clipPath>
      <radialGradient id="te-brake"><stop offset="0" stopColor="#ff5a4d" stopOpacity=".95" /><stop offset=".45" stopColor="#ff2a1f" stopOpacity=".45" /><stop offset="1" stopColor="#ff2a1f" stopOpacity="0" /></radialGradient>
      <linearGradient id="te-sweep"><stop offset="0" stopColor="#ffe9b8" stopOpacity="0" /><stop offset=".5" stopColor="#ffe9b8" stopOpacity=".3" /><stop offset="1" stopColor="#ffe9b8" stopOpacity="0" /></linearGradient>
    </defs>
    <g className="g-drive-world">
      <image href={src} width={ART_W} height={ART_H} />
      <g className="g-drive-brakes"><ellipse cx="497" cy="710" rx="62" ry="38" fill="url(#te-brake)" /><ellipse cx="686" cy="710" rx="62" ry="38" fill="url(#te-brake)" /></g>
    </g>
    <g className="g-drive-cabin">
      <image href={src} width={ART_W} height={ART_H} clipPath="url(#te-cabin)" />
      <circle className="g-drive-gps" cx="876" cy="993" r="20" fill="none" stroke="#ff4438" strokeWidth="5" />
      <rect className="g-drive-sweep" x="-420" y="0" width="360" height={ART_H} fill="url(#te-sweep)" />
    </g>
  </svg>;
}
