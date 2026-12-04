-- ============ FITNESS: server-decided XP / level / streak ============
CREATE OR REPLACE FUNCTION public.fitness_profile_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  -- Client roles cannot set score fields; only server-side (definer) code can.
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.xp := 0; NEW.nivel := 1; NEW.streak_dias := 0; NEW.last_workout_date := NULL;
    ELSE
      NEW.xp := OLD.xp; NEW.nivel := OLD.nivel;
      NEW.streak_dias := OLD.streak_dias; NEW.last_workout_date := OLD.last_workout_date;
      NEW.user_id := OLD.user_id;
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS fitness_profiles_guard ON public.fitness_profiles;
CREATE TRIGGER fitness_profiles_guard BEFORE INSERT OR UPDATE ON public.fitness_profiles
FOR EACH ROW EXECUTE FUNCTION public.fitness_profile_guard();

CREATE OR REPLACE FUNCTION public.fitness_workout_log_before()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _done int := 0; _n int;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.xp_ganho := OLD.xp_ganho;
    NEW.user_id := OLD.user_id;
    NEW.data_treino := OLD.data_treino;
    RETURN NEW;
  END IF;
  NEW.data_treino := CURRENT_DATE;
  IF jsonb_typeof(NEW.exercicios) = 'array' THEN
    SELECT count(*) INTO _done FROM jsonb_array_elements(NEW.exercicios) e
    WHERE jsonb_typeof(e) = 'object' AND (e->>'feito') = 'true';
  END IF;
  _done := LEAST(_done, 40);
  SELECT count(*) INTO _n FROM public.fitness_workout_logs
  WHERE user_id = NEW.user_id AND data_treino = NEW.data_treino;
  NEW.xp_ganho := CASE WHEN _n >= 5 THEN 0 ELSE 30 + 10 * _done END;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.fitness_workout_log_after()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.fitness_profiles SET
      xp = xp + NEW.xp_ganho,
      nivel = floor((xp + NEW.xp_ganho) / 500.0)::int + 1,
      streak_dias = CASE
        WHEN last_workout_date = NEW.data_treino THEN GREATEST(streak_dias, 1)
        WHEN last_workout_date = NEW.data_treino - 1 THEN streak_dias + 1
        ELSE 1 END,
      last_workout_date = NEW.data_treino
    WHERE user_id = NEW.user_id;
    RETURN NEW;
  ELSE
    UPDATE public.fitness_profiles SET
      xp = GREATEST(0, xp - COALESCE(OLD.xp_ganho, 0)),
      nivel = floor(GREATEST(0, xp - COALESCE(OLD.xp_ganho, 0)) / 500.0)::int + 1
    WHERE user_id = OLD.user_id;
    RETURN OLD;
  END IF;
END $$;

DROP TRIGGER IF EXISTS fitness_workout_logs_score_before ON public.fitness_workout_logs;
CREATE TRIGGER fitness_workout_logs_score_before BEFORE INSERT OR UPDATE ON public.fitness_workout_logs
FOR EACH ROW EXECUTE FUNCTION public.fitness_workout_log_before();
DROP TRIGGER IF EXISTS fitness_workout_logs_score_after ON public.fitness_workout_logs;
CREATE TRIGGER fitness_workout_logs_score_after AFTER INSERT OR DELETE ON public.fitness_workout_logs
FOR EACH ROW EXECUTE FUNCTION public.fitness_workout_log_after();

REVOKE EXECUTE ON FUNCTION public.fitness_profile_guard() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fitness_workout_log_before() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fitness_workout_log_after() FROM PUBLIC, anon, authenticated;

-- ============ FITNESS: achievements granted only by the server ============
CREATE OR REPLACE FUNCTION public.fitness_claim_achievements()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  p public.fitness_profiles%ROWTYPE;
  _premium boolean;
  _workouts int; _meals int; _emag int; _water_days int; _mood_days int;
  _water1 boolean; _water_goal boolean; _sleep_goal boolean; _perfect boolean;
  _meta_agua int; _meta_sono numeric;
  _count int := 0; _bonus int := 0; _c int; _b int; _i int;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  SELECT * INTO p FROM public.fitness_profiles WHERE user_id = _uid;
  IF NOT FOUND THEN RETURN jsonb_build_object('count', 0, 'bonus', 0); END IF;

  _premium := COALESCE(public.fitness_is_premium(_uid), false);
  _meta_agua := COALESCE(NULLIF(p.agua_meta_ml, 0), 2500);
  _meta_sono := COALESCE(p.meta_sono_horas, 8);
  SELECT count(*) INTO _workouts FROM public.fitness_workout_logs WHERE user_id = _uid;
  SELECT count(*) INTO _meals FROM public.fitness_meal_logs WHERE user_id = _uid;
  SELECT count(*) INTO _emag FROM public.fitness_emagrecimento_logs WHERE user_id = _uid;
  SELECT count(*) FILTER (WHERE COALESCE(agua_ml,0) >= _meta_agua),
         count(*) FILTER (WHERE COALESCE(humor,'') <> ''),
         COALESCE(bool_or(COALESCE(agua_ml,0) >= 1000), false),
         COALESCE(bool_or(COALESCE(agua_ml,0) >= _meta_agua), false),
         COALESCE(bool_or(COALESCE(sono_horas,0) >= _meta_sono), false),
         COALESCE(bool_or(COALESCE(agua_ml,0) >= _meta_agua AND COALESCE(humor,'') <> ''
                          AND COALESCE(sono_horas,0) >= _meta_sono AND treino_feito), false)
    INTO _water_days, _mood_days, _water1, _water_goal, _sleep_goal, _perfect
  FROM public.fitness_daily_logs WHERE user_id = _uid;

  FOR _i IN 1..3 LOOP
    WITH conds(codigo, ok) AS (VALUES
      ('profile_complete', p.onboarding_completo),
      ('first_workout', _workouts > 0),
      ('workout_10', _workouts >= 10),
      ('workout_50', _workouts >= 50),
      ('first_meal', _meals > 0),
      ('meal_logger_10', _meals >= 10),
      ('streak_3', p.streak_dias >= 3),
      ('streak_7', p.streak_dias >= 7),
      ('streak_14', p.streak_dias >= 14),
      ('streak_30', p.streak_dias >= 30),
      ('streak_60', p.streak_dias >= 60),
      ('level_5', floor(p.xp / 500.0)::int + 1 >= 5),
      ('level_10', floor(p.xp / 500.0)::int + 1 >= 10),
      ('water_1L', _water1),
      ('water_goal_day', _water_goal),
      ('hydration_hero', _water_days >= 7),
      ('sleep_goal_day', _sleep_goal),
      ('mood_logger', _mood_days >= 5),
      ('perfect_day', _perfect),
      ('weight_goal', COALESCE(p.meta_peso > 0 AND p.peso_atual > 0 AND p.peso_atual <= p.meta_peso, false)),
      ('premium_member', _premium),
      ('emagrecimento_start', _emag > 0)
    ), ins AS (
      INSERT INTO public.fitness_user_achievements (user_id, achievement_id)
      SELECT _uid, a.id FROM conds c
      JOIN public.fitness_achievements a ON a.codigo = c.codigo
      WHERE c.ok AND (NOT a.premium OR _premium)
      ON CONFLICT (user_id, achievement_id) DO NOTHING
      RETURNING achievement_id
    )
    SELECT count(*), COALESCE(sum(a.xp_recompensa), 0) INTO _c, _b
    FROM ins JOIN public.fitness_achievements a ON a.id = ins.achievement_id;

    EXIT WHEN _c = 0;
    _count := _count + _c; _bonus := _bonus + _b;
    IF _b > 0 THEN
      UPDATE public.fitness_profiles
        SET xp = xp + _b, nivel = floor((xp + _b) / 500.0)::int + 1
        WHERE user_id = _uid
        RETURNING * INTO p;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('count', _count, 'bonus', _bonus);
END $$;

REVOKE EXECUTE ON FUNCTION public.fitness_claim_achievements() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fitness_claim_achievements() TO authenticated, service_role;

DROP POLICY IF EXISTS "Own unlocked achievements all" ON public.fitness_user_achievements;
CREATE POLICY "Own unlocked achievements select" ON public.fitness_user_achievements
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_super_admin(auth.uid()));
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.fitness_user_achievements FROM anon, authenticated;

-- ============ GESTÃO DE PESSOAS: employee benefit integrity ============
CREATE OR REPLACE FUNCTION public.employee_benefits_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _emp_nome text; _emp_company uuid; _ben_company uuid; _me text;
BEGIN
  SELECT nome, company_id INTO _emp_nome, _emp_company FROM public.employees WHERE id = NEW.employee_id;
  SELECT company_id INTO _ben_company FROM public.benefits WHERE id = NEW.benefit_id;
  IF _emp_company IS DISTINCT FROM NEW.company_id OR _ben_company IS DISTINCT FROM NEW.company_id THEN
    RAISE EXCEPTION 'Funcionário e benefício devem pertencer à mesma empresa.';
  END IF;
  IF COALESCE(NEW.custom_value, 0) < 0 OR COALESCE(NEW.payroll_discount, 0) < 0 OR COALESCE(NEW.dependents_count, 0) < 0 THEN
    RAISE EXCEPTION 'Valores do benefício não podem ser negativos.';
  END IF;
  -- Quem não é administrador não concede nem altera os próprios benefícios.
  IF _uid IS NOT NULL AND NOT public.is_super_admin(_uid)
     AND NOT public.has_role_in_company(_uid, 'admin_empresa'::public.app_role, NEW.company_id) THEN
    SELECT nome INTO _me FROM public.profiles WHERE user_id = _uid;
    IF COALESCE(btrim(_me), '') <> '' AND lower(btrim(_me)) = lower(btrim(COALESCE(_emp_nome, ''))) THEN
      RAISE EXCEPTION 'Somente o administrador da empresa pode alterar os seus próprios benefícios.';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.employee_benefits_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.audit_log (user_id, action, entity_type, entity_id, details, company_id)
  VALUES (auth.uid(), CASE WHEN TG_OP = 'INSERT' THEN 'beneficio_concedido' ELSE 'beneficio_alterado' END,
          'employee_benefits', NEW.id::text,
          jsonb_build_object('employee_id', NEW.employee_id, 'benefit_id', NEW.benefit_id,
                             'custom_value', NEW.custom_value, 'payroll_discount', NEW.payroll_discount,
                             'dependents_count', NEW.dependents_count, 'status', NEW.status),
          NEW.company_id);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS employee_benefits_guard ON public.employee_benefits;
CREATE TRIGGER employee_benefits_guard BEFORE INSERT OR UPDATE ON public.employee_benefits
FOR EACH ROW EXECUTE FUNCTION public.employee_benefits_guard();
DROP TRIGGER IF EXISTS employee_benefits_audit ON public.employee_benefits;
CREATE TRIGGER employee_benefits_audit AFTER INSERT OR UPDATE ON public.employee_benefits
FOR EACH ROW EXECUTE FUNCTION public.employee_benefits_audit();

REVOKE EXECUTE ON FUNCTION public.employee_benefits_guard() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.employee_benefits_audit() FROM PUBLIC, anon, authenticated;

-- ============ LOGIN: company sign-in options only for the signed-in caller ============
CREATE OR REPLACE FUNCTION public.get_auth_methods_for_email(_email text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((
    SELECT c.auth_methods
    FROM public.profiles p
    JOIN public.companies c ON c.id = p.company_id
    WHERE auth.uid() IS NOT NULL AND p.user_id = auth.uid()
    LIMIT 1
  ), '{"email": true, "google": false, "microsoft": false}'::jsonb)
$$;
REVOKE EXECUTE ON FUNCTION public.get_auth_methods_for_email(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_auth_methods_for_email(text) TO authenticated, service_role;