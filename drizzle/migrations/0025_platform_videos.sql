-- 0025 Platform videos: a private bucket for annual-plan videos, owner-bound view tracking and an admin summary.
-- Free videos are served from the site's own files (public/videos); this bucket holds the annual-plan ones.

-- 1) Private bucket. Nothing is public; reading needs a signed URL, and only allowed accounts may create one (policy below).
-- The private bucket platform-videos was created with the storage tool (bucket rows cannot be written from a migration).

-- Who may read (and therefore sign URLs for) annual videos: admins always, and active annual subscribers once
-- paid enforcement is switched on. It reuses my_game_access(), the same server snapshot the games use, so
-- turning payments on opens the videos with no further database change. Browser state never grants access.
CREATE OR REPLACE FUNCTION public.can_watch_annual_videos()
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE _access jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  IF public.has_role(auth.uid(), 'admin') THEN RETURN true; END IF;
  _access := public.my_game_access();
  RETURN coalesce((_access->>'enforcement')::boolean AND (_access->>'entitled')::boolean, false);
END $function$;
REVOKE ALL ON FUNCTION public.can_watch_annual_videos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_watch_annual_videos() TO authenticated;

DROP POLICY IF EXISTS "platform videos: annual plan read" ON storage.objects;
CREATE POLICY "platform videos: annual plan read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'platform-videos' AND public.can_watch_annual_videos());

-- 2) View tracking, one row per viewing session; written only through report_video for the signed-in owner.
CREATE TABLE IF NOT EXISTS public.video_views (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video text NOT NULL CHECK (video ~ '^[a-z0-9-]{2,60}$'),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS video_views_started_idx ON public.video_views (started_at);
CREATE INDEX IF NOT EXISTS video_views_user_idx ON public.video_views (user_id, started_at);
ALTER TABLE public.video_views ENABLE ROW LEVEL SECURITY;
-- No table policies: browsers never read or write rows directly.
REVOKE ALL ON public.video_views FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.report_video(_view_id uuid, _video text, _event text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501'; END IF;
  IF _view_id IS NULL OR coalesce(_video, '') !~ '^[a-z0-9-]{2,60}$'
     OR coalesce(_event, '') NOT IN ('start', 'complete') THEN
    RAISE EXCEPTION 'invalid_video_event' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.video_views WHERE id = _view_id) THEN
    IF (SELECT count(*) FROM public.video_views WHERE user_id = _uid AND started_at > now() - interval '1 day') >= 300 THEN
      RETURN false;
    END IF;
    INSERT INTO public.video_views (id, user_id, video) VALUES (_view_id, _uid, _video)
    ON CONFLICT (id) DO NOTHING;
  END IF;

  IF _event = 'complete' THEN
    UPDATE public.video_views SET completed_at = coalesce(completed_at, now())
    WHERE id = _view_id AND user_id = _uid AND video = _video;
  END IF;
  RETURN true;
END $function$;
REVOKE ALL ON FUNCTION public.report_video(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_video(uuid, text, text) TO authenticated;

-- 3) Admin summary per video for a Cairo-day range; same exclusions as the games summary.
CREATE OR REPLACE FUNCTION public.admin_videos_summary(_from date, _to date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE _res jsonb;
BEGIN
  PERFORM public.admin_require();
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'video', s.video, 'viewers', s.viewers, 'views', s.views, 'completed', s.completed) ORDER BY s.views DESC), '[]'::jsonb) INTO _res
  FROM (
    SELECT vv.video, count(DISTINCT vv.user_id) AS viewers, count(*) AS views, count(vv.completed_at) AS completed
    FROM public.video_views vv
    WHERE vv.started_at >= public.cairo_day_start(_from) AND vv.started_at < public.cairo_day_start(_to + 1)
      AND NOT public.analytics_excluded(vv.user_id)
    GROUP BY vv.video) s;
  RETURN _res;
END $function$;
REVOKE ALL ON FUNCTION public.admin_videos_summary(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_videos_summary(date, date) TO authenticated;