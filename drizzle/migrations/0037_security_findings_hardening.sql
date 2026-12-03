-- 1. Caller binding helper -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.caller_can_inspect_user(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(_user_id = auth.uid(), false)
      OR COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated')
      OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'super_admin')
$$;
REVOKE EXECUTE ON FUNCTION public.caller_can_inspect_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.caller_can_inspect_user(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_user_company_id(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT company_id FROM public.user_roles
  WHERE user_id = _user_id AND company_id IS NOT NULL
    AND public.caller_can_inspect_user(_user_id)
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.get_user_role(_user_id uuid, _company_id uuid)
RETURNS app_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT role FROM public.user_roles
  WHERE user_id = _user_id AND (company_id = _company_id OR role = 'super_admin')
    AND public.caller_can_inspect_user(_user_id)
  ORDER BY CASE role WHEN 'super_admin' THEN 1 WHEN 'admin_empresa' THEN 2 WHEN 'usuario_almox' THEN 3 ELSE 4 END
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.has_active_subscription(user_uuid uuid, check_env text DEFAULT 'live'::text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public.caller_can_inspect_user(user_uuid) AND EXISTS (SELECT 1 FROM public.subscriptions WHERE user_id = user_uuid AND environment = check_env
    AND ((status IN ('active','trialing','past_due') AND (current_period_end IS NULL OR current_period_end > now()))
      OR (status = 'canceled' AND current_period_end > now())));
$$;

CREATE OR REPLACE FUNCTION public.has_clinical_access(_user_id uuid, _company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public.caller_can_inspect_user(_user_id) AND (
         public.is_super_admin(_user_id)
      OR public.is_company_admin(_user_id, _company_id)
      OR EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = _user_id
          AND ur.company_id = _company_id
          AND ur.role IN ('clinica','enfermagem','enfermeiro','recepcionista')
      ))
$$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public.caller_can_inspect_user(_user_id) AND EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.has_role_in_company(_user_id uuid, _role app_role, _company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public.caller_can_inspect_user(_user_id) AND EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
      AND (company_id = _company_id OR role = 'super_admin')
  )
$$;

CREATE OR REPLACE FUNCTION public.is_company_admin(_user_id uuid, _company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public.caller_can_inspect_user(_user_id) AND EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND (
      role = 'super_admin' OR (company_id = _company_id AND role = 'admin_empresa')
    )
  )
$$;

CREATE OR REPLACE FUNCTION public.is_company_member(_user_id uuid, _company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public.caller_can_inspect_user(_user_id) AND EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND (company_id = _company_id OR role = 'super_admin')
  )
$$;

CREATE OR REPLACE FUNCTION public.routine_has_access(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public.caller_can_inspect_user(_uid)
     AND EXISTS (SELECT 1 FROM public.routine_access WHERE user_id = _uid AND status = 'ativo')
$$;

CREATE OR REPLACE FUNCTION public.routine_is_premium(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public.caller_can_inspect_user(_uid) AND EXISTS (SELECT 1 FROM public.routine_access WHERE user_id = _uid AND status = 'ativo'
    AND (
      (plano = 'premium' AND premium_status = 'ativo'
        AND (premium_fim IS NULL OR premium_fim >= (now() AT TIME ZONE 'America/Sao_Paulo')::date))
      OR public.has_product_subscription(_uid, 'rotina_premium')
    ))
$$;

-- 2. Subscription status ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.evaluate_subscription_status(_company_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  c RECORD;
  new_status text;
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated')
     AND NOT public.is_company_member(auth.uid(), _company_id) THEN
    RETURN NULL;
  END IF;

  SELECT next_due_date, grace_days, auto_block, subscription_status
    INTO c FROM public.companies WHERE id = _company_id;

  IF c IS NULL THEN
    RETURN NULL;
  END IF;

  IF c.next_due_date IS NULL THEN
    new_status := 'ativa';
  ELSIF CURRENT_DATE <= c.next_due_date THEN
    new_status := 'ativa';
  ELSIF CURRENT_DATE <= (c.next_due_date + COALESCE(c.grace_days, 0)) THEN
    new_status := 'em_atraso';
  ELSE
    IF c.auto_block THEN
      new_status := 'bloqueada';
    ELSE
      new_status := 'em_atraso';
    END IF;
  END IF;

  IF new_status <> c.subscription_status THEN
    UPDATE public.companies SET subscription_status = new_status WHERE id = _company_id;
  END IF;

  RETURN new_status;
END;
$function$;

-- Billing columns of a company: only Super Admin or server-side routines.
CREATE OR REPLACE FUNCTION public.protect_company_billing_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user IN ('authenticated', 'anon') AND NOT public.is_super_admin(auth.uid()) THEN
    IF NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
       OR NEW.next_due_date IS DISTINCT FROM OLD.next_due_date
       OR NEW.grace_days IS DISTINCT FROM OLD.grace_days
       OR NEW.auto_block IS DISTINCT FROM OLD.auto_block
       OR NEW.monthly_fee IS DISTINCT FROM OLD.monthly_fee
       OR NEW.plan_type IS DISTINCT FROM OLD.plan_type
       OR NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Somente o Super Admin pode alterar os dados de assinatura da empresa';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER protect_company_billing_fields
BEFORE UPDATE ON public.companies
FOR EACH ROW EXECUTE FUNCTION public.protect_company_billing_fields();

-- 3. Login options: same answer for unknown e-mails ------------------------------
CREATE OR REPLACE FUNCTION public.get_auth_methods_for_email(_email text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT COALESCE((
    SELECT c.auth_methods
    FROM public.profiles p
    JOIN public.companies c ON c.id = p.company_id
    WHERE lower(p.email) = lower(_email)
    LIMIT 1
  ), '{"email": true, "google": false, "microsoft": false}'::jsonb)
$$;

-- 4. Destination sector must belong to the company --------------------------------
CREATE OR REPLACE FUNCTION public.deliver_material_request(_request_id uuid, _sector_id uuid DEFAULT NULL::uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  req RECORD;
  mat RECORD;
  target_sector UUID;
  new_stock NUMERIC;
BEGIN
  SELECT * INTO req FROM public.material_requests WHERE id = _request_id FOR UPDATE;
  IF req IS NULL THEN RAISE EXCEPTION 'Solicitação não encontrada'; END IF;

  IF NOT (public.is_company_member(auth.uid(), req.company_id)
          AND public.user_can_write_module(auth.uid(), req.company_id, 'logistica')) THEN
    RAISE EXCEPTION 'Sem permissão para entregar materiais';
  END IF;

  IF lower(req.status) NOT IN ('pendente', 'aprovada', 'aprovado') THEN
    RAISE EXCEPTION 'Solicitação não pode ser entregue (status atual: %)', req.status;
  END IF;

  SELECT * INTO mat FROM public.materials
    WHERE company_id = req.company_id AND codigo = req.codigo
    LIMIT 1 FOR UPDATE;
  IF mat IS NULL THEN
    RAISE EXCEPTION 'Material com código % não encontrado no estoque', req.codigo;
  END IF;

  new_stock := mat.quantidade - req.quantidade;
  IF new_stock < 0 THEN
    RAISE EXCEPTION 'Estoque insuficiente (atual: %, solicitado: %)', mat.quantidade, req.quantidade;
  END IF;

  target_sector := _sector_id;
  IF target_sector IS NULL THEN
    SELECT id INTO target_sector FROM public.sectors
      WHERE company_id = req.company_id AND lower(nome) = lower(req.setor)
      LIMIT 1;
  END IF;
  IF target_sector IS NULL THEN
    RAISE EXCEPTION 'Setor de destino "%" não encontrado. Cadastre-o antes de entregar.', req.setor;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.sectors WHERE id = target_sector AND company_id = req.company_id) THEN
    RAISE EXCEPTION 'Setor de destino não pertence a esta empresa';
  END IF;

  UPDATE public.materials SET quantidade = new_stock WHERE id = mat.id;

  INSERT INTO public.sector_stock (company_id, sector_id, material_id, quantidade)
  VALUES (req.company_id, target_sector, mat.id, req.quantidade)
  ON CONFLICT (company_id, sector_id, material_id)
  DO UPDATE SET quantidade = public.sector_stock.quantidade + EXCLUDED.quantidade,
                updated_at = now();

  INSERT INTO public.stock_movements (company_id, material_id, quantidade, tipo, obs, user_id, sector_id, request_id)
  VALUES (req.company_id, mat.id, req.quantidade, 'transferencia',
          'Entrega solicitação para setor', auth.uid(), target_sector, req.id);

  UPDATE public.material_requests SET status = 'Entregue' WHERE id = req.id;

  RETURN req.id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.transfer_material_to_sector(_company_id uuid, _material_id uuid, _sector_id uuid, _quantidade numeric, _obs text DEFAULT NULL::text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  mat RECORD;
  new_stock NUMERIC;
  mov_id UUID;
BEGIN
  IF _quantidade IS NULL OR _quantidade <= 0 THEN
    RAISE EXCEPTION 'Quantidade inválida';
  END IF;

  IF NOT (public.is_company_member(auth.uid(), _company_id)
          AND (
            public.user_can_write_module(auth.uid(), _company_id, 'logistica')
            OR public.user_can_write_module(auth.uid(), _company_id, 'dispensacao')
            OR public.has_clinical_access(auth.uid(), _company_id)
          )) THEN
    RAISE EXCEPTION 'Sem permissão para transferir materiais';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.sectors WHERE id = _sector_id AND company_id = _company_id) THEN
    RAISE EXCEPTION 'Setor de destino não pertence a esta empresa';
  END IF;

  SELECT * INTO mat FROM public.materials
    WHERE id = _material_id AND company_id = _company_id FOR UPDATE;
  IF mat IS NULL THEN RAISE EXCEPTION 'Material inexistente'; END IF;

  new_stock := mat.quantidade - _quantidade;
  IF new_stock < 0 THEN
    RAISE EXCEPTION 'Estoque insuficiente (atual: %, solicitado: %)', mat.quantidade, _quantidade;
  END IF;

  UPDATE public.materials SET quantidade = new_stock WHERE id = mat.id;

  INSERT INTO public.sector_stock (company_id, sector_id, material_id, quantidade)
  VALUES (_company_id, _sector_id, mat.id, _quantidade)
  ON CONFLICT (company_id, sector_id, material_id)
  DO UPDATE SET quantidade = public.sector_stock.quantidade + EXCLUDED.quantidade,
                updated_at = now();

  INSERT INTO public.stock_movements (company_id, material_id, quantidade, tipo, obs, user_id, sector_id)
  VALUES (_company_id, mat.id, _quantidade, 'transferencia',
          COALESCE(_obs, 'Transferência avulsa para setor'), auth.uid(), _sector_id)
  RETURNING id INTO mov_id;

  RETURN mov_id;
END;
$function$;

-- 5. Fitness: Premium also checked on edits ---------------------------------------
CREATE TRIGGER fitness_meal_premium_update BEFORE UPDATE ON public.fitness_meal_logs
FOR EACH ROW EXECUTE FUNCTION public.fitness_enforce_premium();
CREATE TRIGGER fitness_ach_premium_update BEFORE UPDATE ON public.fitness_user_achievements
FOR EACH ROW EXECUTE FUNCTION public.fitness_enforce_premium();

ALTER POLICY "own diet meals update" ON public.fitness_diet_meals
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND public.fitness_is_premium(auth.uid()));
ALTER POLICY "own diet items insert" ON public.fitness_diet_items
  WITH CHECK (auth.uid() = user_id AND public.fitness_is_premium(auth.uid())
    AND EXISTS (SELECT 1 FROM public.fitness_diet_meals m WHERE m.id = fitness_diet_items.meal_id AND m.user_id = auth.uid()));
ALTER POLICY "own diet items update" ON public.fitness_diet_items
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND public.fitness_is_premium(auth.uid())
    AND EXISTS (SELECT 1 FROM public.fitness_diet_meals m WHERE m.id = fitness_diet_items.meal_id AND m.user_id = auth.uid()));

-- 6. Payroll: server-side access list ---------------------------------------------
CREATE TABLE public.payroll_access (
  user_id uuid PRIMARY KEY,
  granted_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.payroll_access TO authenticated;
GRANT ALL ON public.payroll_access TO service_role;
ALTER TABLE public.payroll_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Super admin manages payroll access" ON public.payroll_access
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "Users see own payroll access" ON public.payroll_access
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.has_payroll_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.is_super_admin(auth.uid())
    OR EXISTS (SELECT 1 FROM public.payroll_access WHERE user_id = auth.uid())
  )
$$;
REVOKE EXECUTE ON FUNCTION public.has_payroll_access() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_payroll_access() TO anon, authenticated, service_role;

CREATE POLICY "Payroll access gate" ON public.payroll_forecast AS RESTRICTIVE
  FOR ALL TO public USING (public.has_payroll_access()) WITH CHECK (public.has_payroll_access());
CREATE POLICY "Payroll access gate" ON public.payroll_config AS RESTRICTIVE
  FOR ALL TO public USING (public.has_payroll_access()) WITH CHECK (public.has_payroll_access());
CREATE POLICY "Payroll access gate" ON public.payroll_events AS RESTRICTIVE
  FOR ALL TO public USING (public.has_payroll_access()) WITH CHECK (public.has_payroll_access());

-- 7. Finanças sharing: only a proven e-mail address counts -------------------------
ALTER TABLE public.personal_email_verifications ADD COLUMN IF NOT EXISTS email text;

CREATE TABLE public.personal_email_pending (
  user_id uuid PRIMARY KEY,
  email text NOT NULL,
  since timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.personal_email_pending TO service_role;
ALTER TABLE public.personal_email_pending ENABLE ROW LEVEL SECURITY;

UPDATE public.personal_email_verifications v
   SET email = lower(u.email)
  FROM auth.users u
 WHERE u.id = v.user_id AND u.email IS NOT NULL
   AND (v.method = 'email_link'
        OR EXISTS (SELECT 1 FROM auth.identities i
                    WHERE i.user_id = u.id AND i.provider IN ('google','azure','apple')
                      AND lower(i.identity_data->>'email') = lower(u.email)));

CREATE OR REPLACE FUNCTION public.personal_verified_email()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT lower(v.email)
    FROM public.personal_email_verifications v
    JOIN auth.users u ON u.id = v.user_id
   WHERE v.user_id = auth.uid() AND v.email IS NOT NULL AND lower(v.email) = lower(u.email)
$$;
REVOKE EXECUTE ON FUNCTION public.personal_verified_email() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.personal_verified_email() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.personal_is_viewer_of(_owner uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.personal_account_shares s
    WHERE s.owner_id = _owner
      AND lower(s.viewer_email) = public.personal_verified_email()
  )
$$;

ALTER POLICY "shares: convidado le o proprio convite" ON public.personal_account_shares
  USING (lower(viewer_email) = public.personal_verified_email());

CREATE OR REPLACE FUNCTION public.personal_email_status()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _created timestamptz;
  _providers jsonb;
  _amr jsonb := COALESCE(auth.jwt()->'amr', '[]'::jsonb);
  _method text;
  _verified timestamptz;
  _cur text;
  _stored text;
  _pend_email text;
  _pend_since timestamptz;
  _link_ts timestamptz;
  _proven boolean;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT created_at, COALESCE(raw_app_meta_data->'providers', '[]'::jsonb), lower(email)
    INTO _created, _providers, _cur FROM auth.users WHERE id = _uid;

  SELECT verified_at, lower(email) INTO _verified, _stored
    FROM public.personal_email_verifications WHERE user_id = _uid;
  SELECT lower(email), since INTO _pend_email, _pend_since
    FROM public.personal_email_pending WHERE user_id = _uid;

  -- Proof bound to the current address: social identity with the same e-mail, or an
  -- e-mail link opened after this address was first seen unproven.
  SELECT max(to_timestamp((a->>'timestamp')::double precision)) INTO _link_ts
    FROM jsonb_array_elements(_amr) a
   WHERE a->>'method' IN ('otp','magiclink','recovery','email/signup','email_change','invite')
     AND (a->>'timestamp') ~ '^[0-9]+(\.[0-9]+)?$';
  _proven := _cur IS NOT NULL AND (
    EXISTS (SELECT 1 FROM auth.identities i
             WHERE i.user_id = _uid AND i.provider IN ('google','azure','apple')
               AND lower(i.identity_data->>'email') = _cur)
    OR COALESCE(_pend_email = _cur AND _link_ts > _pend_since, false)
  );

  IF _verified IS NULL THEN
    IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid) THEN
      _method := 'company';
    ELSIF _providers ?| array['google','azure','apple'] THEN
      _method := 'oauth';
    ELSIF EXISTS (SELECT 1 FROM jsonb_array_elements(_amr) a
                  WHERE a->>'method' IN ('otp','magiclink','recovery','email/signup','email_change','invite')) THEN
      _method := 'email_link';
    END IF;
    IF _method IS NOT NULL THEN
      INSERT INTO public.personal_email_verifications (user_id, method, email)
      VALUES (_uid, _method, CASE WHEN _proven THEN _cur END)
      ON CONFLICT (user_id) DO NOTHING;
      _verified := now();
      IF _proven THEN _stored := _cur; END IF;
    END IF;
  ELSIF _proven AND _stored IS DISTINCT FROM _cur THEN
    UPDATE public.personal_email_verifications SET email = _cur WHERE user_id = _uid;
    _stored := _cur;
  END IF;

  IF _cur IS NOT NULL AND _stored IS NOT DISTINCT FROM _cur THEN
    DELETE FROM public.personal_email_pending WHERE user_id = _uid;
  ELSIF _cur IS NOT NULL AND _pend_email IS DISTINCT FROM _cur THEN
    INSERT INTO public.personal_email_pending (user_id, email, since) VALUES (_uid, _cur, now())
    ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email, since = EXCLUDED.since;
  END IF;

  RETURN jsonb_build_object(
    'verified', _verified IS NOT NULL,
    'created_at', _created,
    'deadline', _created + interval '7 days'
  );
END $function$;