CREATE TABLE public.game_plays (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game text NOT NULL CHECK (game ~ '^[a-z0-9-]{2,40}$'),
  started_at timestamptz NOT NULL DEFAULT now(),
  last_event_at timestamptz NOT NULL DEFAULT now(),
  step smallint CHECK (step BETWEEN 0 AND 50),
  steps smallint CHECK (steps BETWEEN 1 AND 50),
  step_label text CHECK (char_length(step_label) <= 60),
  finished_at timestamptz,
  result text CHECK (result IN ('success', 'fail')),
  score integer CHECK (score BETWEEN 0 AND 100000),
  score_max integer CHECK (score_max BETWEEN 1 AND 100000),
  ending text CHECK (char_length(ending) <= 60)
);
CREATE INDEX game_plays_user_idx ON public.game_plays (user_id, started_at DESC);
CREATE INDEX game_plays_game_idx ON public.game_plays (game, started_at);
ALTER TABLE public.game_plays ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.game_plays FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.game_plays TO service_role;

CREATE OR REPLACE FUNCTION public.report_play(
  _play_id uuid, _game text, _event text,
  _step integer DEFAULT NULL, _steps integer DEFAULT NULL, _step_label text DEFAULT NULL,
  _result text DEFAULT NULL, _score integer DEFAULT NULL, _score_max integer DEFAULT NULL, _ending text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _uid uuid := auth.uid();
  _s smallint := CASE WHEN _step BETWEEN 0 AND 50 THEN _step END;
  _n smallint := CASE WHEN _steps BETWEEN 1 AND 50 THEN _steps END;
  _label text := left(nullif(trim(_step_label), ''), 60);
  _end text := left(nullif(trim(_ending), ''), 60);
  _sc integer := CASE WHEN _score BETWEEN 0 AND 100000 THEN _score END;
  _scm integer := CASE WHEN _score_max BETWEEN 1 AND 100000 THEN _score_max END;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501'; END IF;
  IF _play_id IS NULL OR coalesce(_game, '') !~ '^[a-z0-9-]{2,40}$'
     OR coalesce(_event, '') NOT IN ('start', 'progress', 'finish')
     OR (_event = 'finish' AND coalesce(_result, '') NOT IN ('success', 'fail')) THEN
    RAISE EXCEPTION 'invalid_play_event' USING ERRCODE = '22023';
  END IF;
  IF _s IS NOT NULL AND _n IS NOT NULL AND _s > _n THEN _s := _n; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.game_plays WHERE id = _play_id) THEN
    IF (SELECT count(*) FROM public.game_plays WHERE user_id = _uid AND started_at > now() - interval '1 day') >= 300 THEN
      RETURN false;
    END IF;
    INSERT INTO public.game_plays (id, user_id, game) VALUES (_play_id, _uid, _game) ON CONFLICT (id) DO NOTHING;
  END IF;

  IF _event = 'finish' THEN
    UPDATE public.game_plays SET
      finished_at = now(), last_event_at = now(), result = _result, score = _sc, score_max = _scm, ending = _end,
      step = coalesce(_s, step), steps = coalesce(_n, steps), step_label = coalesce(_label, step_label)
    WHERE id = _play_id AND user_id = _uid AND game = _game AND finished_at IS NULL;
  ELSIF _event = 'progress' THEN
    UPDATE public.game_plays SET
      last_event_at = now(),
      step = CASE WHEN _s IS NOT NULL AND _s >= coalesce(step, -1) THEN _s ELSE step END,
      steps = coalesce(_n, steps),
      step_label = CASE WHEN _s IS NOT NULL AND _s >= coalesce(step, -1) THEN coalesce(_label, step_label) ELSE step_label END
    WHERE id = _play_id AND user_id = _uid AND game = _game AND finished_at IS NULL;
  ELSE
    UPDATE public.game_plays SET last_event_at = now(), steps = coalesce(_n, steps)
    WHERE id = _play_id AND user_id = _uid AND game = _game;
  END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.report_play(uuid, text, text, integer, integer, text, text, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_play(uuid, text, text, integer, integer, text, text, integer, integer, text) TO authenticated;

CREATE TABLE public.admin_user_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('new', 'filtered', 'range', 'all')),
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  user_ids uuid[] NOT NULL,
  row_count integer NOT NULL,
  new_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_user_exports_time_idx ON public.admin_user_exports (created_at DESC);
ALTER TABLE public.admin_user_exports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_user_exports FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_user_exports TO service_role;

CREATE OR REPLACE FUNCTION public.admin_require()
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.admin_require() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.cairo_day_start(_day date)
RETURNS timestamptz LANGUAGE sql IMMUTABLE AS $$ SELECT (_day::timestamp AT TIME ZONE 'Africa/Cairo') $$;

CREATE OR REPLACE FUNCTION public.admin_people()
RETURNS TABLE (user_id uuid, full_name text, phone text, email text, company text, department text, department_other text,
               country text, registered_at timestamptz, phone_confirmed boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT au.id,
         nullif(trim(concat_ws(' ', p.first_name, p.last_name)), ''),
         coalesce(p.phone, CASE WHEN coalesce(au.phone, '') <> '' THEN '+' || au.phone END),
         p.email, p.company_name, p.department, p.department_other,
         coalesce(public.profile_country_from_phone(coalesce(p.phone, '+' || au.phone)), 'unknown'),
         au.created_at, au.phone_confirmed_at IS NOT NULL
  FROM auth.users au LEFT JOIN public.profiles p ON p.user_id = au.id
  WHERE NOT public.analytics_excluded(au.id)
$$;
REVOKE ALL ON FUNCTION public.admin_people() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_users_query(_search text, _department text, _country text, _activity text, _reg_from date, _reg_to date)
RETURNS TABLE (user_id uuid, full_name text, phone text, email text, company text, department text, department_other text,
               country text, registered_at timestamptz, phone_confirmed boolean, games_played integer, last_activity timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH g AS (SELECT gp.user_id, count(DISTINCT gp.game)::int AS n, max(gp.last_event_at) AS last_play FROM public.game_plays gp GROUP BY gp.user_id),
       v AS (SELECT vs.user_id, max(vs.last_seen_at) AS last_seen FROM public.visit_segments vs WHERE vs.user_id IS NOT NULL GROUP BY vs.user_id)
  SELECT pp.user_id, pp.full_name, pp.phone, pp.email, pp.company, pp.department, pp.department_other, pp.country,
         pp.registered_at, pp.phone_confirmed, coalesce(g.n, 0), greatest(g.last_play, v.last_seen)
  FROM public.admin_people() pp
  LEFT JOIN g ON g.user_id = pp.user_id
  LEFT JOIN v ON v.user_id = pp.user_id
  WHERE (nullif(trim(_search), '') IS NULL OR concat_ws(' ', pp.full_name, pp.phone, pp.email, pp.company)
           ILIKE '%' || replace(replace(replace(trim(_search), '\', '\\'), '%', '\%'), '_', '\_') || '%')
    AND (_department IS NULL OR pp.department = _department)
    AND (_country IS NULL OR pp.country = _country)
    AND (_activity IS NULL OR (_activity = 'played') = (coalesce(g.n, 0) > 0))
    AND (_reg_from IS NULL OR pp.registered_at >= public.cairo_day_start(_reg_from))
    AND (_reg_to IS NULL OR pp.registered_at < public.cairo_day_start(_reg_to + 1))
$$;
REVOKE ALL ON FUNCTION public.admin_users_query(text, text, text, text, date, date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_users_page(
  _search text DEFAULT NULL, _department text DEFAULT NULL, _country text DEFAULT NULL, _activity text DEFAULT NULL,
  _reg_from date DEFAULT NULL, _reg_to date DEFAULT NULL,
  _sort text DEFAULT 'registered_at', _dir text DEFAULT 'desc', _limit integer DEFAULT 25, _offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _res jsonb;
BEGIN
  PERFORM public.admin_require();
  WITH q AS (SELECT * FROM public.admin_users_query(_search, _department, _country, _activity, _reg_from, _reg_to)),
  o AS (
    SELECT q.*, row_number() OVER (ORDER BY
      CASE WHEN _sort = 'name' AND _dir = 'asc' THEN q.full_name END ASC NULLS LAST,
      CASE WHEN _sort = 'name' AND _dir <> 'asc' THEN q.full_name END DESC NULLS LAST,
      CASE WHEN _sort = 'last_activity' AND _dir = 'asc' THEN q.last_activity END ASC NULLS LAST,
      CASE WHEN _sort = 'last_activity' AND _dir <> 'asc' THEN q.last_activity END DESC NULLS LAST,
      CASE WHEN _sort = 'games' AND _dir = 'asc' THEN q.games_played END ASC,
      CASE WHEN _sort = 'games' AND _dir <> 'asc' THEN q.games_played END DESC,
      CASE WHEN _dir = 'asc' THEN q.registered_at END ASC,
      q.registered_at DESC, q.user_id) AS rn
    FROM q)
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM q),
    'rows', coalesce((SELECT jsonb_agg(to_jsonb(o) - 'rn' ORDER BY o.rn) FROM o
                      WHERE o.rn > greatest(_offset, 0) AND o.rn <= greatest(_offset, 0) + least(greatest(_limit, 1), 100)), '[]'::jsonb),
    'countries', coalesce((SELECT jsonb_object_agg(c.country, c.n) FROM (SELECT pp.country, count(*) AS n FROM public.admin_people() pp GROUP BY pp.country) c), '{}'::jsonb)
  ) INTO _res;
  RETURN _res;
END $$;
REVOKE ALL ON FUNCTION public.admin_users_page(text, text, text, text, date, date, text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_users_page(text, text, text, text, date, date, text, text, integer, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_user_profile(_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _res jsonb;
BEGIN
  PERFORM public.admin_require();
  SELECT jsonb_build_object(
    'user_id', au.id,
    'full_name', nullif(trim(concat_ws(' ', p.first_name, p.last_name)), ''),
    'phone', coalesce(p.phone, CASE WHEN coalesce(au.phone, '') <> '' THEN '+' || au.phone END),
    'email', p.email, 'company', p.company_name, 'department', p.department, 'department_other', p.department_other,
    'country', coalesce(public.profile_country_from_phone(coalesce(p.phone, '+' || au.phone)), 'unknown'),
    'registered_at', au.created_at, 'phone_confirmed', au.phone_confirmed_at IS NOT NULL,
    'visits', (SELECT count(DISTINCT vs.visit_id) FROM public.visit_segments vs WHERE vs.user_id = au.id),
    'last_seen', greatest((SELECT max(vs.last_seen_at) FROM public.visit_segments vs WHERE vs.user_id = au.id),
                          (SELECT max(gp.last_event_at) FROM public.game_plays gp WHERE gp.user_id = au.id)),
    'games', coalesce((
      SELECT jsonb_agg(x ORDER BY x->>'last_at' DESC) FROM (
        SELECT jsonb_build_object(
          'game', gp.game, 'plays', count(*), 'finished', count(gp.finished_at),
          'successes', count(*) FILTER (WHERE gp.result = 'success'),
          'last_at', max(gp.last_event_at),
          'latest', (SELECT to_jsonb(l) - 'user_id' FROM public.game_plays l WHERE l.user_id = au.id AND l.game = gp.game ORDER BY l.started_at DESC LIMIT 1),
          'best', (SELECT to_jsonb(b) - 'user_id' FROM public.game_plays b WHERE b.user_id = au.id AND b.game = gp.game AND b.finished_at IS NOT NULL
                   ORDER BY (b.result = 'success') DESC, b.score DESC NULLS LAST, b.finished_at DESC LIMIT 1)
        ) AS x
        FROM public.game_plays gp WHERE gp.user_id = au.id GROUP BY gp.game) per_game), '[]'::jsonb),
    'recent', coalesce((
      SELECT jsonb_agg(to_jsonb(r) - 'user_id' ORDER BY r.last_event_at DESC)
      FROM (SELECT * FROM public.game_plays gp WHERE gp.user_id = au.id ORDER BY gp.last_event_at DESC LIMIT 15) r), '[]'::jsonb)
  ) INTO _res
  FROM auth.users au LEFT JOIN public.profiles p ON p.user_id = au.id
  WHERE au.id = _user_id;
  RETURN _res;
END $$;
REVOKE ALL ON FUNCTION public.admin_user_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_user_profile(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_games_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _res jsonb;
BEGIN
  PERFORM public.admin_require();
  WITH p AS (
    SELECT gp.* FROM public.game_plays gp
    WHERE gp.started_at >= public.cairo_day_start(_from) AND gp.started_at < public.cairo_day_start(_to + 1)
      AND NOT public.analytics_excluded(gp.user_id)),
  best AS (SELECT p.game, p.user_id, max(p.step) AS max_step FROM p GROUP BY p.game, p.user_id),
  steps AS (
    SELECT s.game, jsonb_agg(jsonb_build_object('step', s.k, 'label', s.label, 'players', s.players) ORDER BY s.k) AS steps
    FROM (
      SELECT k.game, k.k,
        (SELECT p2.step_label FROM p p2 WHERE p2.game = k.game AND p2.step = k.k AND p2.step_label IS NOT NULL ORDER BY p2.last_event_at DESC LIMIT 1) AS label,
        (SELECT count(*) FROM best b WHERE b.game = k.game AND b.max_step >= k.k) AS players
      FROM (SELECT DISTINCT p.game, generate_series(1, p.steps) AS k FROM p WHERE p.steps IS NOT NULL) k
    ) s GROUP BY s.game),
  endings AS (
    SELECT e.game, jsonb_object_agg(e.ending, e.n) AS endings
    FROM (SELECT p.game, p.ending, count(*) AS n FROM p WHERE p.finished_at IS NOT NULL AND p.ending IS NOT NULL GROUP BY p.game, p.ending) e
    GROUP BY e.game)
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'game', g.game, 'players', g.players, 'plays', g.plays, 'finished', g.finished, 'successes', g.successes,
    'steps', coalesce(st.steps, '[]'::jsonb), 'endings', coalesce(en.endings, '{}'::jsonb))), '[]'::jsonb) INTO _res
  FROM (SELECT p.game, count(DISTINCT p.user_id) AS players, count(*) AS plays, count(p.finished_at) AS finished,
               count(*) FILTER (WHERE p.result = 'success') AS successes FROM p GROUP BY p.game) g
  LEFT JOIN steps st ON st.game = g.game LEFT JOIN endings en ON en.game = g.game;
  RETURN _res;
END $$;
REVOKE ALL ON FUNCTION public.admin_games_summary(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_games_summary(date, date) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_period_kpis(_from date, _to date)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH b AS (SELECT public.cairo_day_start(_from) AS a, public.cairo_day_start(_to + 1) AS z),
  vis AS (SELECT DISTINCT vs.visit_id, vs.user_id FROM public.visit_segments vs, b
          WHERE vs.started_at >= b.a AND vs.started_at < b.z AND NOT public.analytics_excluded(vs.user_id)),
  newu AS (SELECT pp.user_id FROM public.admin_people() pp, b WHERE pp.registered_at >= b.a AND pp.registered_at < b.z),
  plays AS (SELECT gp.* FROM public.game_plays gp, b WHERE gp.started_at >= b.a AND gp.started_at < b.z AND NOT public.analytics_excluded(gp.user_id))
  SELECT jsonb_build_object(
    'new_users', (SELECT count(*) FROM newu),
    'visits', (SELECT count(DISTINCT visit_id) FROM vis),
    'visits_signed_in', (SELECT count(DISTINCT visit_id) FROM vis WHERE user_id IS NOT NULL),
    'active_players', (SELECT count(DISTINCT user_id) FROM plays),
    'plays', (SELECT count(*) FROM plays),
    'finished_plays', (SELECT count(*) FROM plays WHERE finished_at IS NOT NULL),
    'new_users_played', (SELECT count(*) FROM newu WHERE EXISTS (SELECT 1 FROM public.game_plays gp WHERE gp.user_id = newu.user_id)),
    'new_users_finished', (SELECT count(*) FROM newu WHERE EXISTS (SELECT 1 FROM public.game_plays gp WHERE gp.user_id = newu.user_id AND gp.finished_at IS NOT NULL)))
$$;
REVOKE ALL ON FUNCTION public.admin_period_kpis(date, date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_overview_v2(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _len integer := (_to - _from) + 1; _res jsonb;
BEGIN
  PERFORM public.admin_require();
  IF _len < 1 OR _len > 3660 THEN RAISE EXCEPTION 'invalid_period' USING ERRCODE = '22023'; END IF;
  SELECT jsonb_build_object(
    'current', public.admin_period_kpis(_from, _to),
    'previous', public.admin_period_kpis(_from - _len, _from - 1),
    'daily', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'day', d::date,
        'signups', (SELECT count(*) FROM public.admin_people() pp WHERE pp.registered_at >= public.cairo_day_start(d::date) AND pp.registered_at < public.cairo_day_start(d::date + 1)),
        'visits', (SELECT count(DISTINCT vs.visit_id) FROM public.visit_segments vs WHERE vs.started_at >= public.cairo_day_start(d::date) AND vs.started_at < public.cairo_day_start(d::date + 1) AND NOT public.analytics_excluded(vs.user_id)),
        'plays', (SELECT count(*) FROM public.game_plays gp WHERE gp.started_at >= public.cairo_day_start(d::date) AND gp.started_at < public.cairo_day_start(d::date + 1) AND NOT public.analytics_excluded(gp.user_id))
      ) ORDER BY d) FROM generate_series(_from, _to, interval '1 day') d), '[]'::jsonb),
    'hours', coalesce((
      SELECT jsonb_agg(jsonb_build_object('dow', h.dow, 'hour', h.hr, 'visits', h.n))
      FROM (SELECT extract(dow FROM v.first_at AT TIME ZONE 'Africa/Cairo')::int AS dow, extract(hour FROM v.first_at AT TIME ZONE 'Africa/Cairo')::int AS hr, count(*) AS n
            FROM (SELECT vs.visit_id, min(vs.started_at) AS first_at FROM public.visit_segments vs
                  WHERE vs.started_at >= public.cairo_day_start(_from) AND vs.started_at < public.cairo_day_start(_to + 1) AND NOT public.analytics_excluded(vs.user_id)
                  GROUP BY vs.visit_id) v GROUP BY 1, 2) h), '[]'::jsonb),
    'returning_users', (
      SELECT count(*) FROM (SELECT vs.user_id FROM public.visit_segments vs
        WHERE vs.user_id IS NOT NULL AND vs.started_at >= public.cairo_day_start(_from) AND vs.started_at < public.cairo_day_start(_to + 1) AND NOT public.analytics_excluded(vs.user_id)
        GROUP BY vs.user_id HAVING count(DISTINCT (vs.started_at AT TIME ZONE 'Africa/Cairo')::date) > 1) r)
  ) INTO _res;
  RETURN _res;
END $$;
REVOKE ALL ON FUNCTION public.admin_overview_v2(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_overview_v2(date, date) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_export_rows(_ids uuid[])
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(q) - 'user_id' - 'last_activity' - 'phone_confirmed' ORDER BY q.registered_at, q.user_id), '[]'::jsonb)
  FROM public.admin_users_query(NULL, NULL, NULL, NULL, NULL, NULL) q WHERE q.user_id = ANY(_ids)
$$;
REVOKE ALL ON FUNCTION public.admin_export_rows(uuid[]) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_export_users(_kind text, _filters jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _ids uuid[]; _since timestamptz; _until timestamptz; _id uuid; _f jsonb := coalesce(_filters, '{}'::jsonb);
BEGIN
  PERFORM public.admin_require();
  IF _kind = 'new' THEN
    PERFORM pg_advisory_xact_lock(hashtext('admin_user_exports:new'));
    SELECT max(e.new_until) INTO _since FROM public.admin_user_exports e WHERE e.kind = 'new';
    SELECT array_agg(pp.user_id ORDER BY pp.registered_at), max(pp.registered_at) INTO _ids, _until
    FROM public.admin_people() pp
    WHERE (_since IS NULL OR pp.registered_at > _since) AND pp.registered_at <= now() - interval '1 minute';
  ELSIF _kind IN ('filtered', 'range', 'all') THEN
    SELECT array_agg(q.user_id ORDER BY q.registered_at) INTO _ids
    FROM public.admin_users_query(
      CASE WHEN _kind = 'filtered' THEN _f->>'search' END,
      CASE WHEN _kind = 'filtered' THEN _f->>'department' END,
      CASE WHEN _kind = 'filtered' THEN _f->>'country' END,
      CASE WHEN _kind = 'filtered' THEN _f->>'activity' END,
      CASE WHEN _kind <> 'all' THEN (_f->>'reg_from')::date END,
      CASE WHEN _kind <> 'all' THEN (_f->>'reg_to')::date END) q;
  ELSE
    RAISE EXCEPTION 'invalid_export' USING ERRCODE = '22023';
  END IF;
  IF coalesce(array_length(_ids, 1), 0) = 0 THEN
    RETURN jsonb_build_object('export_id', NULL, 'rows', '[]'::jsonb);
  END IF;
  INSERT INTO public.admin_user_exports (admin_id, kind, filters, user_ids, row_count, new_until)
  VALUES (auth.uid(), _kind, CASE WHEN _kind = 'all' THEN '{}'::jsonb ELSE _f END, _ids, array_length(_ids, 1), _until)
  RETURNING id INTO _id;
  RETURN jsonb_build_object('export_id', _id, 'rows', public.admin_export_rows(_ids));
END $$;
REVOKE ALL ON FUNCTION public.admin_export_users(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_export_users(text, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_export_again(_export_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _ids uuid[];
BEGIN
  PERFORM public.admin_require();
  SELECT e.user_ids INTO _ids FROM public.admin_user_exports e WHERE e.id = _export_id;
  IF _ids IS NULL THEN RAISE EXCEPTION 'not_found' USING ERRCODE = '22023'; END IF;
  RETURN jsonb_build_object('export_id', _export_id, 'rows', public.admin_export_rows(_ids));
END $$;
REVOKE ALL ON FUNCTION public.admin_export_again(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_export_again(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_export_status()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _since timestamptz; _res jsonb;
BEGIN
  PERFORM public.admin_require();
  SELECT max(e.new_until) INTO _since FROM public.admin_user_exports e WHERE e.kind = 'new';
  SELECT jsonb_build_object(
    'pending_new', (SELECT count(*) FROM public.admin_people() pp WHERE (_since IS NULL OR pp.registered_at > _since) AND pp.registered_at <= now() - interval '1 minute'),
    'last_new', (SELECT jsonb_build_object('at', e.created_at, 'by', coalesce(nullif(p.first_name, ''), 'مسؤول'), 'rows', e.row_count)
                 FROM public.admin_user_exports e LEFT JOIN public.profiles p ON p.user_id = e.admin_id
                 WHERE e.kind = 'new' ORDER BY e.created_at DESC LIMIT 1),
    'total', (SELECT count(*) FROM public.admin_people()),
    'history', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', h.id, 'at', h.created_at, 'kind', h.kind, 'rows', h.row_count, 'by', h.by_name) ORDER BY h.created_at DESC)
      FROM (SELECT e.id, e.created_at, e.kind, e.row_count, coalesce(nullif(p.first_name, ''), 'مسؤول') AS by_name
            FROM public.admin_user_exports e LEFT JOIN public.profiles p ON p.user_id = e.admin_id
            ORDER BY e.created_at DESC LIMIT 20) h), '[]'::jsonb)
  ) INTO _res;
  RETURN _res;
END $$;
REVOKE ALL ON FUNCTION public.admin_export_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_export_status() TO authenticated;