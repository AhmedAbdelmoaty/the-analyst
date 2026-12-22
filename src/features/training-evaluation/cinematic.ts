// Central typed registry for the cinematic Training Evaluation art (files live in /public/training-evaluation).
const C = "/training-evaluation/characters/";
const S = "/training-evaluation/scenes/";

export const CHARACTERS = {
  analyst: `${C}character-analyst-default.webp`,
  seif: `${C}character-seif-default.webp`,
  tarek: `${C}character-tarek-default.webp`,
} as const;

export const ATTENDANT = {
  default: `${C}character-parking-attendant-default.webp`,
  talking: `${C}character-parking-attendant-talking.webp`,
  objecting: `${C}character-parking-attendant-objecting.webp`,
  requestingPayment: `${C}character-parking-attendant-requesting-payment.webp`,
  angry: `${C}character-parking-attendant-angry.webp`,
  happy: `${C}character-parking-attendant-happy.webp`,
} as const;

export type MotionPreset = "briefing" | "travel" | "drive" | "parking" | "conversation" | "thinking" | "analysis" | "submission" | "victory" | "failure" | "timeout";

export interface CineScene { src: string; preset: MotionPreset; focus: string }

export const CINE = {
  briefing: { src: `${S}scene-01-seif-briefing.webp`, preset: "briefing", focus: "50% 35%" },
  enterCar: { src: `${S}scene-03-analyst-entering-car.webp`, preset: "travel", focus: "50% 55%" },
  driving: { src: `${S}scene-04-driving.webp`, preset: "drive", focus: "50% 45%" },
  parkingProgress: { src: `${S}scene-05a-parking-in-progress.webp`, preset: "parking", focus: "50% 50%" },
  parkingDone: { src: `${S}scene-05b-parking-completed.webp`, preset: "parking", focus: "50% 50%" },
  paymentRequest: { src: `${S}scene-06-parking-payment-request.webp`, preset: "conversation", focus: "50% 38%" },
  payLater: { src: `${S}scene-07-parking-pay-later.webp`, preset: "conversation", focus: "50% 38%" },
  payTen: { src: `${S}scene-08-parking-pay-10-egp.webp`, preset: "conversation", focus: "50% 38%" },
  payFifty: { src: `${S}scene-09-parking-pay-50-egp.webp`, preset: "conversation", focus: "50% 38%" },
  tarekWelcome: { src: `${S}scene-10-tarek-welcome.webp`, preset: "conversation", focus: "50% 35%" },
  tarekReport: { src: `${S}scene-11-tarek-evaluation-report.webp`, preset: "conversation", focus: "50% 38%" },
  officeEntry: { src: `${S}scene-12-analyst-office-entry.webp`, preset: "travel", focus: "50% 40%" },
  thinking: { src: `${S}scene-13-decision-thinking.webp`, preset: "thinking", focus: "50% 30%" },
  investigation: { src: `${S}scene-14-evaluation-investigation.webp`, preset: "thinking", focus: "50% 30%" },
  dashboard: { src: `${S}scene-14b-data-dashboard.webp`, preset: "analysis", focus: "50% 35%" },
  sending: { src: `${S}scene-15-sending-recommendation.webp`, preset: "submission", focus: "50% 35%" },
  victory: { src: `${S}scene-16-correct-recommendation-phone.webp`, preset: "victory", focus: "50% 32%" },
  failure: { src: `${S}scene-17-incorrect-recommendation-phone.webp`, preset: "failure", focus: "50% 32%" },
  timeout: { src: `${S}scene-18-time-expired-phone.webp`, preset: "timeout", focus: "50% 32%" },
} as const satisfies Record<string, CineScene>;

export type CineKey = keyof typeof CINE;

// Locations choose the cut style; camera choreography never advances gameplay.
export const CINE_LOCATION: Record<CineKey, string> = {
  briefing: "seif", enterCar: "car", driving: "car",
  parkingProgress: "parking", parkingDone: "parking", paymentRequest: "parking",
  payLater: "parking", payTen: "parking", payFifty: "parking",
  tarekWelcome: "training", tarekReport: "training", officeEntry: "analysis",
  thinking: "analysis", investigation: "analysis", dashboard: "analysis", sending: "analysis",
  victory: "ending", failure: "ending", timeout: "ending",
};

export type Speaking = "player" | "other";
/** Where each person's face is in the art (percent), so the camera can lean towards the one talking. */
export const CINE_FACES: Partial<Record<CineKey, Partial<Record<Speaking, readonly [number, number]>>>> = {
  briefing: { other: [72, 33] },
  parkingProgress: { other: [76, 28] }, parkingDone: { other: [76, 28] },
  paymentRequest: { player: [26, 24], other: [80, 26] }, payLater: { player: [26, 24], other: [80, 27] },
  payTen: { player: [30, 24], other: [80, 28] }, payFifty: { player: [30, 24], other: [78, 27] },
  tarekWelcome: { player: [24, 24], other: [80, 24] }, tarekReport: { player: [24, 34], other: [74, 32] },
  victory: { player: [40, 34] }, failure: { player: [46, 38] }, timeout: { player: [50, 42] },
};

/** How one shot hands over to the next. */
export type CineCut = "dissolve" | "push" | "whip" | "dip";
export function cineCut(from: CineKey, to: CineKey): CineCut {
  if (to === "driving" || (from === "officeEntry" && CINE_LOCATION[to] === "analysis")) return "push";
  if (from === "driving") return "whip";
  return CINE_LOCATION[from] === CINE_LOCATION[to] ? "dissolve" : "dip";
}

/** Light and air that belong to the place, not to the picture. */
export const CINE_AIR: Record<CineKey, "street" | "room" | null> = Object.fromEntries((Object.keys(CINE) as CineKey[]).map(k => {
  const place = CINE_LOCATION[k];
  return [k, k === "driving" || place === "ending" ? null : place === "car" || place === "parking" ? "street" : "room"];
})) as Record<CineKey, "street" | "room" | null>;

const cache = new Map<string, Promise<void>>();
export function preload(src: string): Promise<void> {
  let p = cache.get(src);
  if (!p) {
    const img = new Image();
    img.src = src;
    p = (img.decode ? img.decode() : new Promise<void>((r) => { img.onload = () => r(); })).catch(() => undefined);
    cache.set(src, p);
  }
  return p;
}
export const preloadAll = (srcs: string[]) => srcs.forEach((s) => { void preload(s); });

export const PRELOAD_GROUPS = {
  start: [CINE.briefing.src, CINE.enterCar.src, CINE.driving.src, CHARACTERS.seif, CHARACTERS.analyst],
  road: [CINE.parkingProgress.src, CINE.parkingDone.src, CINE.paymentRequest.src, CINE.payLater.src, CINE.payTen.src, CINE.payFifty.src, ...Object.values(ATTENDANT), CINE.tarekWelcome.src, CHARACTERS.tarek],
  meeting: [CINE.tarekReport.src, CINE.officeEntry.src, CINE.thinking.src],
  office: [CINE.investigation.src, CINE.dashboard.src, CINE.sending.src],
  endings: [CINE.victory.src, CINE.failure.src, CINE.timeout.src],
};
