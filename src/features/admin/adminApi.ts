/** Admin data: every call is a server RPC that checks the admin role (see drizzle/migrations/0024_game_plays_and_admin_reports.sql). */
import { supabase } from "@/integrations/supabase/client";
import type { Play } from "./gameReport";

type Rpc = (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
// Called as a method so the client keeps its `this`.
const rpc: Rpc = (fn, args) => (supabase.rpc as unknown as Rpc).call(supabase, fn, args);
async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await rpc(fn, args);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data as T;
}

export type Kpis = { new_users: number; visits: number; visits_signed_in: number; active_players: number; plays: number; finished_plays: number; new_users_played: number; new_users_finished: number };
export type Overview = {
  current: Kpis; previous: Kpis;
  daily: { day: string; signups: number; visits: number; plays: number }[];
  hours: { dow: number; hour: number; visits: number }[];
  returning_users: number;
};
export const fetchOverview = (from: string, to: string) => call<Overview>("admin_overview_v2", { _from: from, _to: to });

export type GameSummary = { game: string; players: number; plays: number; finished: number; successes: number; steps: { step: number; label: string | null; players: number }[]; endings: Record<string, number> };
export const fetchGames = (from: string, to: string) => call<GameSummary[]>("admin_games_summary", { _from: from, _to: to });

export type UserFilters = { search?: string; department?: string; country?: string; activity?: "played" | "never"; reg_from?: string; reg_to?: string };
export type UserRow = {
  user_id: string; full_name: string | null; phone: string | null; email: string | null; company: string | null;
  department: string | null; department_other: string | null; country: string; registered_at: string;
  phone_confirmed: boolean; games_played: number; last_activity: string | null;
};
export type UsersPage = { total: number; rows: UserRow[]; countries: Record<string, number> };
export const fetchUsers = (f: UserFilters, page: number, pageSize: number) => call<UsersPage>("admin_users_page", {
  _search: f.search || null, _department: f.department || null, _country: f.country || null, _activity: f.activity || null,
  _reg_from: f.reg_from || null, _reg_to: f.reg_to || null, _sort: "registered_at", _dir: "desc", _limit: pageSize, _offset: page * pageSize,
});

export type UserProfile = Omit<UserRow, "games_played" | "last_activity"> & {
  visits: number; last_seen: string | null;
  games: { game: string; plays: number; finished: number; successes: number; last_at: string; latest: Play; best: Play | null }[];
  recent: Play[];
};
export const fetchProfile = (userId: string) => call<UserProfile | null>("admin_user_profile", { _user_id: userId });

export type ExportKind = "new" | "filtered" | "range" | "all";
export type ExportRow = Omit<UserRow, "user_id" | "last_activity" | "phone_confirmed">;
export type ExportResult = { export_id: string | null; rows: ExportRow[] };
export type ExportStatus = {
  pending_new: number; total: number;
  last_new: { at: string; by: string; rows: number } | null;
  history: { id: string; at: string; kind: ExportKind; rows: number; by: string }[];
};
export const fetchExportStatus = () => call<ExportStatus>("admin_export_status");
export const exportUsers = (kind: ExportKind, filters: UserFilters = {}) => call<ExportResult>("admin_export_users", { _kind: kind, _filters: filters });
export const exportAgain = (id: string) => call<ExportResult>("admin_export_again", { _export_id: id });

export type VideoSummary = { video: string; viewers: number; views: number; completed: number };
export const fetchVideos = (from: string, to: string) => call<VideoSummary[]>("admin_videos_summary", { _from: from, _to: to });
