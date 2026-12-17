-- STAGED, NOT APPLIED. Lives outside drizzle/ and supabase/ so nothing deploys it automatically.
-- Apply only after owner approval (for example by asking Lovable's agent to add it as a migration).
--
-- Why: event_begin currently does `ON CONFLICT ... DO UPDATE SET play_started_at = clock_timestamp()`,
-- so a player can press Start again (or call the RPC again) and restart their own server clock before
-- submitting. The play clock must start once per round, at the first Start.
--
-- Based on the live definition read on 2026-12-17; the only change is the added WHERE clause: the clock
-- is written only while play_started_at is still NULL (a row made earlier by event_join has no clock yet).
-- Grants are unchanged because CREATE OR REPLACE keeps them.

CREATE OR REPLACE FUNCTION public.event_begin()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _s timestamptz;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
 SELECT started_at INTO _s FROM event_challenge WHERE id = 1;
 IF _s IS NULL THEN RETURN; END IF;
 IF EXISTS (SELECT 1 FROM event_results WHERE user_id = auth.uid() AND challenge_started_at = _s) THEN RETURN; END IF;
 INSERT INTO event_players (user_id, challenge_started_at, play_started_at) VALUES (auth.uid(), _s, clock_timestamp())
 ON CONFLICT (user_id, challenge_started_at) DO UPDATE SET play_started_at = clock_timestamp()
   WHERE event_players.play_started_at IS NULL;
END $function$;
