-- Round rule: only players who press Start AFTER the admin starts the round count.
-- Play time = Start (event_begin) -> submitted recommendation (event_submit), measured by the server.
-- Nothing is accepted after the admin announces, and the clock can never be reset by a restart.

CREATE OR REPLACE FUNCTION public.event_begin()
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE c event_challenge;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
 SELECT * INTO c FROM event_challenge WHERE id = 1;
 IF c.started_at IS NULL OR c.results_revealed_at IS NOT NULL THEN RETURN; END IF;
 INSERT INTO event_players (user_id, challenge_started_at, play_started_at) VALUES (auth.uid(), c.started_at, clock_timestamp())
 ON CONFLICT (user_id, challenge_started_at) DO UPDATE SET play_started_at = coalesce(event_players.play_started_at, excluded.play_started_at);
END $function$;

CREATE OR REPLACE FUNCTION public.event_submit(_claim text, _evidence text)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE c event_challenge; _p timestamptz; _now timestamptz := clock_timestamp();
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
 SELECT * INTO c FROM event_challenge WHERE id = 1;
 IF c.started_at IS NULL OR c.results_revealed_at IS NOT NULL THEN RETURN false; END IF;
 SELECT play_started_at INTO _p FROM event_players WHERE user_id = auth.uid() AND challenge_started_at = c.started_at;
 IF _p IS NULL OR _p < c.started_at THEN RETURN false; END IF;
 INSERT INTO event_results (user_id, challenge_started_at, claim, evidence, correct, call_ended_at, completed_at, duration_seconds)
 VALUES (auth.uid(), c.started_at, left(_claim, 40), left(_evidence, 40), _claim = 'notRep' AND _evidence = 'respondents',
         _now, _now, greatest(0, extract(epoch FROM _now - _p))::int)
 ON CONFLICT (user_id, challenge_started_at) DO NOTHING;
 RETURN true;
END $function$;

CREATE OR REPLACE FUNCTION public.event_call_ended()
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.event_ranked()
 RETURNS TABLE(rank bigint, user_id uuid, full_name text, completed_at timestamp with time zone)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT row_number() OVER (ORDER BY r.duration_seconds, r.completed_at, r.id), r.user_id,
   trim(coalesce(p.first_name,'') || ' ' || coalesce(p.last_name,'')), r.completed_at
 FROM event_results r
 JOIN event_challenge c ON c.id = 1 AND r.challenge_started_at = c.started_at
 JOIN event_players ep ON ep.user_id = r.user_id AND ep.challenge_started_at = r.challenge_started_at AND ep.play_started_at >= c.started_at
 LEFT JOIN profiles p ON p.user_id = r.user_id
 WHERE r.correct AND r.completed_at IS NOT NULL AND r.duration_seconds IS NOT NULL AND NOT has_role(r.user_id, 'admin')
   AND (c.results_revealed_at IS NULL OR r.completed_at <= c.results_revealed_at)
 ORDER BY r.duration_seconds, r.completed_at, r.id
$function$;

CREATE OR REPLACE FUNCTION public.event_admin_history()
 RETURNS TABLE(challenge_started_at timestamp with time zone, rank bigint, full_name text, phone text, email text, company_name text, department text, duration_seconds integer, finished_at timestamp with time zone)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
 RETURN QUERY
 SELECT r.challenge_started_at,
   row_number() OVER (PARTITION BY r.challenge_started_at ORDER BY r.duration_seconds, r.completed_at, r.id),
   trim(coalesce(p.first_name,'') || ' ' || coalesce(p.last_name,'')),
   p.phone, p.email, p.company_name, coalesce(nullif(p.department_other,''), p.department),
   r.duration_seconds, r.completed_at
 FROM event_results r
 JOIN event_players ep ON ep.user_id = r.user_id AND ep.challenge_started_at = r.challenge_started_at AND ep.play_started_at >= r.challenge_started_at
 LEFT JOIN profiles p ON p.user_id = r.user_id
 WHERE r.correct AND r.completed_at IS NOT NULL AND r.duration_seconds IS NOT NULL AND NOT has_role(r.user_id, 'admin')
 ORDER BY r.challenge_started_at DESC, 2;
END $function$;

DROP FUNCTION IF EXISTS public.event_admin_export();
CREATE FUNCTION public.event_admin_export()
 RETURNS TABLE(rank bigint, full_name text, phone text, email text, company_name text, department text, lead_status text, correct boolean, duration_seconds integer, finished_at timestamp with time zone, joined_at timestamp with time zone, challenge_started_at timestamp with time zone, began_at timestamp with time zone)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
 RETURN QUERY
 SELECT CASE WHEN ep.challenge_started_at = c.started_at THEN rk.rank END,
   coalesce(nullif(trim(coalesce(p.first_name,'') || ' ' || coalesce(p.last_name,'')), ''), p.display_name, ''),
   p.phone, p.email, p.company_name,
   coalesce(nullif(p.department_other,''), p.department), p.lead_status, coalesce(r.correct, false),
   CASE WHEN r.completed_at IS NOT NULL THEN r.duration_seconds END, r.completed_at, p.created_at, ep.challenge_started_at,
   CASE WHEN ep.play_started_at >= ep.challenge_started_at THEN ep.play_started_at END
 FROM profiles p
 JOIN event_challenge c ON c.id = 1
 LEFT JOIN LATERAL (SELECT e.* FROM event_players e WHERE e.user_id = p.user_id ORDER BY e.challenge_started_at DESC LIMIT 1) ep ON true
 LEFT JOIN event_results r ON r.user_id = p.user_id AND r.challenge_started_at = ep.challenge_started_at
 LEFT JOIN event_ranked() rk ON rk.user_id = p.user_id AND ep.challenge_started_at = c.started_at
 WHERE NOT has_role(p.user_id, 'admin')
 ORDER BY p.created_at DESC;
END $function$;
REVOKE ALL ON FUNCTION public.event_admin_export() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.event_admin_export() TO authenticated;