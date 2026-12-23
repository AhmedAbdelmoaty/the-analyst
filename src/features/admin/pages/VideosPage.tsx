import { useQuery } from "@tanstack/react-query";
import { LoadError, Loading, PageHead, PeriodPicker, usePeriod } from "../AdminShell";
import { fetchVideos } from "../adminApi";
import { num, pct } from "../format";
import { periodLabel } from "../periods";
import { VIDEO_CATALOG } from "@/features/videos/catalog";

export default function VideosPage() {
  const { period } = usePeriod();
  const q = useQuery({ queryKey: ["admin", "videos", period.from, period.to], queryFn: () => fetchVideos(period.from, period.to), retry: false });
  const byId = new Map((q.data ?? []).map(v => [v.video, v]));
  const notReady = (q.error as { code?: string } | null)?.code === "PGRST202";

  return <>
    <PageHead title="الفيديوهات" subtitle={periodLabel(period)}><PeriodPicker /></PageHead>
    {q.isLoading ? <Loading /> : notReady ? <p className="adm-empty">ستظهر إحصائيات الفيديوهات هنا فور تفعيلها.</p> : q.error ? <LoadError error={q.error} /> :
      <section className="adm-grid-3">
        {VIDEO_CATALOG.map(({ id, title }) => {
          const v = byId.get(id) ?? { viewers: 0, views: 0, completed: 0 };
          return <div key={id} className="adm-game">
            <b>{title}</b>
            <dl style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
              <div><dt>المشاهدون</dt><dd>{num(v.viewers)}</dd></div>
              <div><dt>المشاهدات</dt><dd>{num(v.views)}</dd></div>
              <div><dt>نسبة الإكمال</dt><dd>{pct(v.completed, v.views)}</dd></div>
            </dl>
          </div>;
        })}
      </section>}
  </>;
}
