/* Visual harness only: replaces the Supabase client's admin RPCs and table reads with fixed sample data. */
import { supabase } from "../../src/integrations/supabase/client";

const day = (offset: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - offset); return d.toISOString().slice(0, 10); };
const iso = (offsetDays: number, hour = 10) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - offsetDays); d.setUTCHours(hour, 15, 0, 0); return d.toISOString(); };
const people = [
  ["منى عادل", "+201001234821", "mona@example.com", "شركة النيل للأغذية", "human_resources", "EG", 2],
  ["كريم فؤاد", "+201121230934", "karim@example.com", "بنك القاهرة الرقمي", "ld_training", "EG", 1],
  ["سارة محمود", "+201091237712", "sara@example.com", "مجموعة دلتا", "sales", "EG", 3],
  ["يوسف الشريف", "+966551234210", "yousef@example.com", "شركة الأفق", "other", "SA", 0],
  ["نهى إبراهيم", "+201011235530", "noha@example.com", "مستشفيات الشفاء", "finance", "EG", 1],
  ["عمر حسن", "+201151230081", "omar@example.com", "إتش آر بلس", "it_data_bi", "EG", 2],
  ["ريم طارق", "+201281236619", "reem@example.com", "شركة المستقبل", "marketing", "EG", 1],
].map(([full_name, phone, email, company, department, country, games_played], i) => ({
  user_id: `00000000-0000-4000-8000-00000000000${i}`, full_name, phone, email, company, department, department_other: department === "other" ? "Quality" : null,
  country, registered_at: iso(i, 9 + i), phone_confirmed: i !== 3, games_played, last_activity: iso(i, 12),
}));
const signups = [1,2,0,3,2,4,3,5,2,1,3,4,6,5,3,2,4,7,5,3,2,4,6,8,5,9,12,7,4,3];
const visits = [12,18,9,22,30,25,20,34,28,19,24,31,40,37,29,26,33,45,41,30,27,35,48,55,44,72,92,60,38,30];
const kpis = (k: number) => ({ new_users: Math.round(118 * k), visits: Math.round(1240 * k), visits_signed_in: Math.round(612 * k), active_players: Math.round(96 * k), plays: Math.round(170 * k), finished_plays: Math.round(142 * k), new_users_played: Math.round(96 * k), new_users_finished: Math.round(71 * k) });
const play = (game: string, extra: object) => ({ id: crypto.randomUUID(), game, started_at: iso(1), last_event_at: iso(0, 11), step: null, steps: null, step_label: null, finished_at: null, result: null, score: null, score_max: null, ending: null, ...extra });
const games = [
  { game: "problem-decomposition", players: 64, plays: 92, finished: 65, successes: 53, steps: [{ step: 1, label: "أزمة المدينة", players: 55 }, { step: 2, label: "أزمة المدينة", players: 41 }, { step: 3, label: "أزمة المبيعات", players: 33 }], endings: {} },
  { game: "training-evaluation", players: 41, plays: 48, finished: 40, successes: 22, steps: [{ step: 1, label: "التكليف", players: 41 }, { step: 2, label: "الطريق", players: 40 }, { step: 3, label: "الاجتماع", players: 39 }, { step: 4, label: "التحليل", players: 36 }, { step: 5, label: "القرار", players: 34 }], endings: { win: 22, timeout: 10 } },
  { game: "problem-framing", players: 27, plays: 30, finished: 19, successes: 12, steps: [{ step: 1, label: "جمع المعلومات", players: 24 }, { step: 2, label: "صياغة المشكلة", players: 19 }, { step: 3, label: "إرسال التقرير", players: 18 }, { step: 4, label: "النتيجة", players: 17 }], endings: {} },
];
const RPC: Record<string, (args: Record<string, unknown>) => unknown> = {
  admin_overview_v2: () => ({
    current: kpis(1), previous: { ...kpis(0.85), finished_plays: 146 },
    daily: signups.map((s, i) => ({ day: day(29 - i), signups: s, visits: visits[i], plays: s * 2 })),
    hours: Array.from({ length: 7 * 24 }, (_, i) => ({ dow: Math.floor(i / 24), hour: i % 24, visits: Math.round(((i % 24) >= 18 && (i % 24) <= 22 ? 9 : (i % 24) >= 9 && (i % 24) <= 17 ? 4 : 1) * (Math.floor(i / 24) === 2 || Math.floor(i / 24) === 3 ? 1.4 : 1)) })),
    returning_users: 58,
  }),
  admin_games_summary: () => games,
  admin_users_page: (a) => ({ total: (a._limit as number) === 1 ? 145 : 59, rows: (a._limit as number) === 1 ? people.slice(0, 1) : (a._limit as number) === 5 ? people.slice(0, 3) : people, countries: { EG: 139, SA: 5, unknown: 1 } }),
  admin_user_profile: () => ({ ...people[0], visits: 4, last_seen: iso(0, 12),
    games: [
      { game: "problem-decomposition", plays: 2, finished: 1, successes: 1, last_at: iso(0, 12), latest: play("problem-decomposition", { finished_at: iso(0, 12), result: "success", score: 7, score_max: 9 }), best: play("problem-decomposition", { finished_at: iso(0, 12), result: "success", score: 7, score_max: 9 }) },
      { game: "training-evaluation", plays: 1, finished: 1, successes: 0, last_at: iso(1, 18), latest: play("training-evaluation", { finished_at: iso(1, 18), result: "fail", ending: "timeout" }), best: play("training-evaluation", { finished_at: iso(1, 18), result: "fail", ending: "timeout" }) },
      { game: "problem-framing", plays: 1, finished: 0, successes: 0, last_at: iso(1, 16), latest: play("problem-framing", { step: 2, steps: 4 }), best: null },
    ],
    recent: [play("problem-decomposition", { last_event_at: iso(0, 12), finished_at: iso(0, 12), result: "success", score: 7, score_max: 9 }), play("training-evaluation", { last_event_at: iso(1, 18), finished_at: iso(1, 18), result: "fail", ending: "timeout" }), play("problem-framing", { last_event_at: iso(1, 16), step: 2, steps: 4 })],
  }),
  admin_export_status: () => ({ pending_new: 23, total: 145, last_new: { at: iso(6), by: "أحمد", rows: 38 }, history: [{ id: "e1", at: iso(6), kind: "new", rows: 38, by: "أحمد" }, { id: "e2", at: iso(13), kind: "new", rows: 44, by: "المدير" }, { id: "e3", at: iso(20), kind: "all", rows: 40, by: "أحمد" }] }),
};
const client = supabase as unknown as Record<string, unknown>;
client.rpc = async (fn: string, args: Record<string, unknown> = {}) => (RPC[fn] ? { data: RPC[fn](args), error: null } : { data: null, error: { message: "missing", code: "PGRST202" } });
// Sample GA4 summary, shaped like the admin-traffic Edge Function's reply.
Object.defineProperty(client, "functions", { configurable: true, value: { invoke: async (name: string) => name === "admin-traffic" ? { data: {
  total: 612,
  channels: [{ name: "Organic Social", sessions: 288 }, { name: "Direct", sessions: 171 }, { name: "Organic Search", sessions: 96 }, { name: "Referral", sessions: 41 }, { name: "Unassigned", sessions: 16 }],
  sources: [{ name: "m.facebook.com", sessions: 190 }, { name: "(direct)", sessions: 171 }, { name: "l.facebook.com", sessions: 62 }, { name: "google", sessions: 96 }, { name: "linkedin.com", sessions: 28 }, { name: "wa.me", sessions: 19 }],
  devices: [{ name: "mobile", sessions: 431 }, { name: "desktop", sessions: 172 }, { name: "tablet", sessions: 9 }],
  countries: [{ name: "EG", sessions: 540 }, { name: "SA", sessions: 38 }, { name: "AE", sessions: 21 }, { name: "(not set)", sessions: 13 }],
} , error: null } : { data: null, error: { message: "missing" } } } });
const TABLES: Record<string, unknown[]> = {
  game_feedback: [
    { id: "f1", created_at: iso(0, 12), user_id: people[0].user_id, game_id: "problem-decomposition", category: "gameplay", option: "المرحلة طويلة", note: "المرحلة الثانية تحتاج تلميحًا إضافيًا.", device: "mobile" },
    { id: "f2", created_at: iso(1, 15), user_id: people[1].user_id, game_id: "training-evaluation", category: "technical", option: "الصوت", note: null, device: "desktop" },
  ],
  game_ratings: [{ user_id: people[0].user_id, game_id: "problem-decomposition", stars: 5 }, { user_id: people[1].user_id, game_id: "training-evaluation", stars: 4 }, { user_id: people[2].user_id, game_id: "problem-decomposition", stars: 4 }],
  profiles: people.map((p) => ({ user_id: p.user_id, first_name: p.full_name, last_name: "", phone: p.phone })),
};
client.from = (table: string) => {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "order", "limit", "eq"]) chain[m] = () => chain;
  chain.then = (resolve: (v: unknown) => void) => resolve({ data: TABLES[table] ?? [], error: null });
  return chain;
};
