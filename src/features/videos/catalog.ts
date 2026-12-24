import type { GameTier } from "@/features/entitlement/access";

/** Short lesson videos shown in the hub beside the games, with the games' tiers and locks. */
export type VideoOrientation = "landscape" | "portrait";
export type VideoQuality = "1080" | "720";

export interface CatalogVideo {
  id: string;
  title: string;
  /** The short name written on the cover; the full title shows in the player. */
  cardTitle: string;
  description: string;
  category: string;
  /** Shown on the card, e.g. "1:10". */
  duration: string;
  /** Same meaning as a game's tier: annual videos need the yearly plan once payments are on. */
  tier: GameTier;
  /** Same meaning as a game's lock: Coming Soon for everyone but admins. Open it together with the paid games, when payments go live. */
  locked: boolean;
  /** Free videos: a folder under /videos. Annual videos: a folder in the private `platform-videos` bucket. */
  folder: string;
  posters: Record<VideoOrientation, string>;
}

export const VIDEO_CATALOG: CatalogVideo[] = [
  {
    id: "correlation-vs-causation",
    title: "الآيس كريم والغرق: ارتباط ولا سبب؟",
    cardTitle: "الآيس كريم والغرق",
    description: "رقمين بيطلعوا وينزلوا مع بعض… هل واحد فيهم هو السبب فعلًا؟ دقيقة تخليك تبص للأرقام بعين تانية.",
    category: "الارتباط وفحص الأدلة",
    duration: "1:10",
    tier: "free",
    locked: false,
    folder: "correlation-vs-causation",
    posters: { landscape: "/videos/correlation-vs-causation/poster-landscape.webp", portrait: "/videos/correlation-vs-causation/poster-portrait.webp" },
  },
  {
    id: "flaw-of-averages",
    title: "فخ المتوسط: لما الرقم يكدب عليك",
    cardTitle: "فخ المتوسط",
    description: "متوسط المرتبات عالي… بس هل ده معناه إن الكل مرتاح؟ اعرف إمتى المتوسط يضلّلك وتبص على إيه بداله.",
    category: "تحليل البيانات",
    duration: "1:30",
    tier: "annual",
    locked: true,
    folder: "flaw-of-averages",
    posters: { landscape: "/videos/posters/flaw-of-averages-landscape.webp", portrait: "/videos/posters/flaw-of-averages-portrait.webp" },
  },
  {
    id: "survivorship-bias",
    title: "تحيّز الناجين: فين الناس اللي مشيت؟",
    cardTitle: "تحيّز الناجين",
    description: "90% من العملاء راضيين… ونص العملاء مشيوا. إزاي ده ممكن يحصل؟ اعرف مين اللي ناقص من بياناتك قبل ما تصدّق الرقم.",
    category: "تحليل البيانات",
    duration: "1:27",
    tier: "annual",
    locked: true,
    folder: "survivorship-bias",
    posters: { landscape: "/videos/posters/survivorship-bias-landscape.webp", portrait: "/videos/posters/survivorship-bias-portrait.webp" },
  },
];

export const videoFile = (orientation: VideoOrientation, quality: VideoQuality) => `${orientation}-${quality}.mp4`;
