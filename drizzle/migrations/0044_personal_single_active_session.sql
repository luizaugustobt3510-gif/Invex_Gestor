CREATE TABLE public.personal_active_sessions (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(user_id) ON DELETE CASCADE,
 session_id uuid NOT NULL,
 session_created_at timestamptz NOT NULL
);
GRANT SELECT ON public.personal_active_sessions TO authenticated;
GRANT ALL ON public.personal_active_sessions TO service_role;
ALTER TABLE public.personal_active_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_session_read ON public.personal_active_sessions FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE FUNCTION public.personal_session_is_active() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT auth.uid() IS NOT NULL AND NOT EXISTS (
 SELECT 1 FROM public.personal_active_sessions s WHERE s.user_id = auth.uid()
 AND s.session_id IS DISTINCT FROM NULLIF(auth.jwt()->>'session_id','')::uuid
); $$;
REVOKE ALL ON FUNCTION public.personal_session_is_active() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.personal_session_is_active() TO authenticated, service_role;

CREATE FUNCTION public.personal_claim_session() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE uid uuid := auth.uid(); sid uuid := NULLIF(auth.jwt()->>'session_id','')::uuid; started timestamptz;
BEGIN
 IF uid IS NULL OR sid IS NULL THEN RAISE EXCEPTION 'Sessão inválida'; END IF;
 SELECT created_at INTO started FROM auth.sessions WHERE id = sid AND user_id = uid;
 IF started IS NULL THEN RETURN false; END IF;
 INSERT INTO public.personal_active_sessions AS active (user_id,session_id,session_created_at)
 VALUES (uid,sid,started)
 ON CONFLICT (user_id) DO UPDATE SET session_id = EXCLUDED.session_id, session_created_at = EXCLUDED.session_created_at
 WHERE active.session_id = EXCLUDED.session_id OR (EXCLUDED.session_created_at, EXCLUDED.session_id) > (active.session_created_at,active.session_id);
 RETURN public.personal_session_is_active();
END; $$;
REVOKE ALL ON FUNCTION public.personal_claim_session() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.personal_claim_session() TO authenticated;

DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['fitness_daily_logs','fitness_diet_items','fitness_diet_meals','fitness_emagrecimento_logs','fitness_friends','fitness_meal_logs','fitness_measurements','fitness_profiles','fitness_user_achievements','fitness_workout_exercises','fitness_workout_logs','fitness_workouts','personal_account_shares','personal_budgets','personal_categories','personal_people','personal_transactions','routine_goals','routine_habit_logs','routine_habits','routine_notes','routine_reminders','routine_tasks','routine_weekly_reviews'] LOOP
 EXECUTE format('CREATE POLICY personal_active_session_gate ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.personal_session_is_active())) WITH CHECK ((SELECT public.personal_session_is_active()))',t);
 END LOOP;
END $$;
COMMENT ON TABLE public.personal_active_sessions IS 'One active personal-app auth session per account; Gestor tables and login remain unchanged.';