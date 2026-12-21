import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { ADMIN_GAMES, gameTitle as gameLabel } from '@/features/admin/gameReport';
import { cairoDateTime, downloadCsv } from '@/lib/analytics/export';

/* eslint-disable @typescript-eslint/no-explicit-any */
const db = supabase as any;
const CAT: Record<string, string> = { technical: 'مشكلة تقنية', gameplay: 'طريقة اللعب', idea: 'فكرة' };

export default function AdminFeedback() {
  const [game, setGame] = useState('all');
  const [cat, setCat] = useState('all');
  const q = useQuery({ queryKey: ['adm-feedback'], queryFn: async () => {
    const [fb, rt, pr] = await Promise.all([
      db.from('game_feedback').select('*').order('created_at', { ascending: false }).limit(1000),
      db.from('game_ratings').select('*').order('updated_at', { ascending: false }).limit(5000),
      db.from('profiles').select('user_id, first_name, last_name, display_name, phone').limit(10000),
    ]);
    if (fb.error) throw fb.error; if (rt.error) throw rt.error;
    const people = Object.fromEntries((pr.data ?? []).map((p: any) => [p.user_id, p]));
    return { feedback: fb.data as any[], ratings: rt.data as any[], people };
  } });
  const d = q.data;
  const name = (id: string) => { const p = d?.people[id]; return p ? [p.first_name, p.last_name].filter(Boolean).join(' ') || p.display_name || '—' : '—'; };
  const rows = useMemo(() => (d?.feedback ?? []).filter(r => (game === 'all' || r.game_id === game) && (cat === 'all' || r.category === cat)), [d, game, cat]);
  const stats = useMemo(() => {
    const m: Record<string, { sum: number; n: number }> = {};
    (d?.ratings ?? []).forEach(r => { (m[r.game_id] ??= { sum: 0, n: 0 }); m[r.game_id].sum += r.stars; m[r.game_id].n++; });
    return m;
  }, [d]);
  const rating = (uid: string, g: string) => d?.ratings.find(r => r.user_id === uid && r.game_id === g)?.stars ?? '';
  const H = ['التاريخ', 'اللاعب', 'الهاتف', 'اللعبة', 'النوع', 'الاختيار', 'النص', 'التقييم', 'الجهاز', 'الشاشة'];
  const exportCsv = () => downloadCsv({ name: 'feedback', columns: H.map((h, i) => ({ key: `c${i}`, header: h, text: true })),
    rows: rows.map(r => Object.fromEntries([cairoDateTime(r.created_at), name(r.user_id), d?.people[r.user_id]?.phone ?? '', gameLabel(r.game_id), CAT[r.category] ?? r.category, r.option, r.note ?? '', String(rating(r.user_id, r.game_id)), r.device ?? '', r.screen ?? ''].map((v, i) => [`c${i}`, v]))) }, 'player-feedback.csv');
  if (q.isLoading) return <p className="adm-empty">جارٍ التحميل…</p>;
  if (q.error) return <p className="adm-empty">تعذّر تحميل آراء اللاعبين.</p>;
  const cols = ['التاريخ', 'اللاعب', 'الهاتف', 'اللعبة', 'النوع', 'الاختيار', 'النص', 'التقييم', 'الجهاز'];
  return <>
    {Object.keys(stats).length
      ? <div className="adm-grid-4">{Object.entries(stats).map(([g, s]) => <div key={g} className="adm-kpi"><span>{gameLabel(g)}</span><strong>★ {(s.sum / s.n).toFixed(1)}</strong><small>{s.n} تقييم</small></div>)}</div>
      : <p className="adm-note">لا توجد تقييمات بعد.</p>}
    <div className="adm-filters">
      <select className="adm-field" value={game} onChange={e => setGame(e.target.value)} aria-label="اللعبة"><option value="all">كل الألعاب</option>{ADMIN_GAMES.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</select>
      <select className="adm-field" value={cat} onChange={e => setCat(e.target.value)} aria-label="نوع الملاحظة"><option value="all">كل الأنواع</option>{Object.entries(CAT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      <span className="adm-note">{rows.length} ملاحظة</span>
      <button type="button" className="adm-btn ghost" style={{ marginInlineStart: 'auto' }} onClick={exportCsv} disabled={!rows.length}>تصدير CSV</button>
    </div>
    <div className="adm-table-wrap"><table className="adm-t"><thead><tr>{cols.map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map(r => <tr key={r.id}><td className="muted" dir="ltr">{cairoDateTime(r.created_at)}</td><td>{name(r.user_id)}</td><td dir="ltr">{d?.people[r.user_id]?.phone ?? '—'}</td><td>{gameLabel(r.game_id)}</td><td>{CAT[r.category]}</td><td>{r.option}</td><td style={{ whiteSpace: 'pre-wrap', maxWidth: 320 }}>{r.note ?? '—'}</td><td>{rating(r.user_id, r.game_id) ? `★ ${rating(r.user_id, r.game_id)}` : '—'}</td><td className="muted">{r.device}</td></tr>)}
      {!rows.length && <tr><td colSpan={cols.length} className="adm-empty">لا توجد ملاحظات بعد.</td></tr>}</tbody></table></div>
  </>;
}
