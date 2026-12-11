
CREATE TABLE public.maintenance_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  nome text NOT NULL,
  responsavel text,
  telefone text,
  endereco text,
  portal_token text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  portal_ativo boolean NOT NULL DEFAULT true,
  pmoc_responsavel_tecnico text,
  pmoc_periodicidade_dias integer NOT NULL DEFAULT 30,
  pmoc_checklist jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX maintenance_clients_company_idx ON public.maintenance_clients (company_id, nome);

CREATE TABLE public.maintenance_machines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.maintenance_clients(id) ON DELETE CASCADE,
  tag text NOT NULL,
  nome text NOT NULL,
  tipo text NOT NULL DEFAULT 'Split',
  marca text,
  modelo text,
  capacidade_btu integer,
  setor text,
  local text,
  qr_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  ativo boolean NOT NULL DEFAULT true,
  observacoes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, tag)
);
CREATE INDEX maintenance_machines_company_idx ON public.maintenance_machines (company_id);

CREATE SEQUENCE public.maintenance_ticket_seq START 1001;

CREATE TABLE public.maintenance_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.maintenance_clients(id) ON DELETE CASCADE,
  machine_id uuid REFERENCES public.maintenance_machines(id) ON DELETE SET NULL,
  codigo integer NOT NULL DEFAULT nextval('public.maintenance_ticket_seq'),
  solicitante_nome text NOT NULL,
  solicitante_setor text NOT NULL,
  problema text NOT NULL,
  descricao text,
  status text NOT NULL DEFAULT 'novo'
    CHECK (status IN ('novo','aceito','em_atendimento','pendente_retorno','concluido','recusado')),
  tipo_visita text CHECK (tipo_visita IS NULL OR tipo_visita IN ('primeira_visita','retorno')),
  visita_em timestamptz,
  resposta text,
  tecnico_nome text,
  atualizado_por_nome text,
  arquivado boolean NOT NULL DEFAULT false,
  origem text NOT NULL DEFAULT 'portal',
  tracking_token text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  concluido_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER SEQUENCE public.maintenance_ticket_seq OWNED BY public.maintenance_tickets.codigo;
CREATE INDEX maintenance_tickets_company_idx ON public.maintenance_tickets (company_id, created_at DESC);
CREATE INDEX maintenance_tickets_client_idx ON public.maintenance_tickets (client_id);
CREATE INDEX maintenance_tickets_machine_idx ON public.maintenance_tickets (machine_id);

CREATE TABLE public.maintenance_ticket_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.maintenance_tickets(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  status text NOT NULL,
  mensagem text,
  autor_nome text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX maintenance_ticket_events_ticket_idx ON public.maintenance_ticket_events (ticket_id, created_at);
CREATE INDEX maintenance_ticket_events_company_idx ON public.maintenance_ticket_events (company_id);

CREATE TABLE public.maintenance_signatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.maintenance_clients(id) ON DELETE CASCADE,
  signer_nome text NOT NULL,
  signer_cargo text,
  image_data text NOT NULL,
  created_by uuid,
  created_by_nome text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX maintenance_signatures_company_idx ON public.maintenance_signatures (company_id);
CREATE INDEX maintenance_signatures_client_idx ON public.maintenance_signatures (client_id);

CREATE TABLE public.pmoc_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.maintenance_clients(id) ON DELETE CASCADE,
  machine_id uuid NOT NULL REFERENCES public.maintenance_machines(id) ON DELETE CASCADE,
  ticket_id uuid REFERENCES public.maintenance_tickets(id) ON DELETE SET NULL,
  tipo text NOT NULL DEFAULT 'preventiva' CHECK (tipo IN ('preventiva','corretiva')),
  executado_em timestamptz NOT NULL DEFAULT now(),
  tecnico_id uuid,
  tecnico_nome text NOT NULL,
  checklist jsonb NOT NULL DEFAULT '[]'::jsonb,
  observacoes text,
  proxima_data date,
  signature_id uuid REFERENCES public.maintenance_signatures(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pmoc_records_company_idx ON public.pmoc_records (company_id, executado_em DESC);
CREATE INDEX pmoc_records_client_idx ON public.pmoc_records (client_id);
CREATE INDEX pmoc_records_machine_idx ON public.pmoc_records (machine_id, executado_em DESC);
CREATE INDEX pmoc_records_ticket_idx ON public.pmoc_records (ticket_id);
CREATE INDEX pmoc_records_signature_idx ON public.pmoc_records (signature_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.maintenance_clients, public.maintenance_machines, public.maintenance_tickets, public.pmoc_records TO authenticated;
GRANT SELECT ON public.maintenance_ticket_events, public.maintenance_signatures TO authenticated;
GRANT ALL ON public.maintenance_clients, public.maintenance_machines, public.maintenance_tickets, public.maintenance_ticket_events, public.maintenance_signatures, public.pmoc_records TO service_role;
GRANT USAGE ON SEQUENCE public.maintenance_ticket_seq TO authenticated, service_role;

ALTER TABLE public.maintenance_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_ticket_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_signatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pmoc_records ENABLE ROW LEVEL SECURITY;

-- Leitura: membros da empresa (Super Admin incluso em is_company_member)
CREATE POLICY "Members view maintenance_clients" ON public.maintenance_clients FOR SELECT TO authenticated
  USING (public.is_company_member((select auth.uid()), company_id));
CREATE POLICY "Members view maintenance_machines" ON public.maintenance_machines FOR SELECT TO authenticated
  USING (public.is_company_member((select auth.uid()), company_id));
CREATE POLICY "Members view maintenance_tickets" ON public.maintenance_tickets FOR SELECT TO authenticated
  USING (public.is_company_member((select auth.uid()), company_id));
CREATE POLICY "Members view maintenance_ticket_events" ON public.maintenance_ticket_events FOR SELECT TO authenticated
  USING (public.is_company_member((select auth.uid()), company_id));
CREATE POLICY "Members view maintenance_signatures" ON public.maintenance_signatures FOR SELECT TO authenticated
  USING (public.is_company_member((select auth.uid()), company_id));
CREATE POLICY "Members view pmoc_records" ON public.pmoc_records FOR SELECT TO authenticated
  USING (public.is_company_member((select auth.uid()), company_id));

-- Escrita: permissão no módulo Manutenção
CREATE POLICY "Module write maintenance_clients insert" ON public.maintenance_clients FOR INSERT TO authenticated
  WITH CHECK (public.user_can_write_module((select auth.uid()), company_id, 'manutencao'));
CREATE POLICY "Module write maintenance_clients update" ON public.maintenance_clients FOR UPDATE TO authenticated
  USING (public.user_can_write_module((select auth.uid()), company_id, 'manutencao'))
  WITH CHECK (public.user_can_write_module((select auth.uid()), company_id, 'manutencao'));
CREATE POLICY "Module write maintenance_clients delete" ON public.maintenance_clients FOR DELETE TO authenticated
  USING (public.user_can_write_module((select auth.uid()), company_id, 'manutencao'));

CREATE POLICY "Module write maintenance_machines insert" ON public.maintenance_machines FOR INSERT TO authenticated
  WITH CHECK (public.user_can_write_module((select auth.uid()), company_id, 'manutencao'));
CREATE POLICY "Module write maintenance_machines update" ON public.maintenance_machines FOR UPDATE TO authenticated
  USING (public.user_can_write_module((select auth.uid()), company_id, 'manutencao'))
  WITH CHECK (public.user_can_write_module((select auth.uid()), company_id, 'manutencao'));
CREATE POLICY "Module write maintenance_machines delete" ON public.maintenance_machines FOR DELETE TO authenticated
  USING (public.user_can_write_module((select auth.uid()), company_id, 'manutencao'));

CREATE POLICY "Module write maintenance_tickets insert" ON public.maintenance_tickets FOR INSERT TO authenticated
  WITH CHECK (public.user_can_write_module((select auth.uid()), company_id, 'manutencao'));
CREATE POLICY "Module write maintenance_tickets update" ON public.maintenance_tickets FOR UPDATE TO authenticated
  USING (public.user_can_write_module((select auth.uid()), company_id, 'manutencao'))
  WITH CHECK (public.user_can_write_module((select auth.uid()), company_id, 'manutencao'));
CREATE POLICY "Module write maintenance_tickets delete" ON public.maintenance_tickets FOR DELETE TO authenticated
  USING (public.user_can_write_module((select auth.uid()), company_id, 'manutencao'));

-- PMOC assinado não pode mais ser alterado nem apagado pelo cliente
CREATE POLICY "Module write pmoc_records insert" ON public.pmoc_records FOR INSERT TO authenticated
  WITH CHECK (signature_id IS NULL AND public.user_can_write_module((select auth.uid()), company_id, 'manutencao'));
CREATE POLICY "Module write pmoc_records update" ON public.pmoc_records FOR UPDATE TO authenticated
  USING (signature_id IS NULL AND public.user_can_write_module((select auth.uid()), company_id, 'manutencao'))
  WITH CHECK (signature_id IS NULL AND public.user_can_write_module((select auth.uid()), company_id, 'manutencao'));
CREATE POLICY "Module write pmoc_records delete" ON public.pmoc_records FOR DELETE TO authenticated
  USING (signature_id IS NULL AND public.user_can_write_module((select auth.uid()), company_id, 'manutencao'));

-- Mesma empresa em toda a cadeia (empresa atendida -> máquina -> chamado/PMOC)
CREATE OR REPLACE FUNCTION public.maintenance_chain_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _c uuid; _mc uuid; _mcl uuid;
BEGIN
  SELECT company_id INTO _c FROM public.maintenance_clients WHERE id = NEW.client_id;
  IF _c IS NULL OR _c <> NEW.company_id THEN
    RAISE EXCEPTION 'Empresa atendida não pertence a esta empresa';
  END IF;
  IF TG_TABLE_NAME IN ('maintenance_tickets','pmoc_records') AND NEW.machine_id IS NOT NULL THEN
    SELECT company_id, client_id INTO _mc, _mcl FROM public.maintenance_machines WHERE id = NEW.machine_id;
    IF _mc IS NULL OR _mc <> NEW.company_id OR _mcl <> NEW.client_id THEN
      RAISE EXCEPTION 'Máquina não pertence a esta empresa atendida';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.maintenance_chain_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER maintenance_machines_guard BEFORE INSERT OR UPDATE ON public.maintenance_machines
  FOR EACH ROW EXECUTE FUNCTION public.maintenance_chain_guard();
CREATE TRIGGER maintenance_tickets_guard BEFORE INSERT OR UPDATE ON public.maintenance_tickets
  FOR EACH ROW EXECUTE FUNCTION public.maintenance_chain_guard();
CREATE TRIGGER pmoc_records_guard BEFORE INSERT OR UPDATE ON public.pmoc_records
  FOR EACH ROW EXECUTE FUNCTION public.maintenance_chain_guard();

CREATE TRIGGER maintenance_clients_updated BEFORE UPDATE ON public.maintenance_clients
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER maintenance_machines_updated BEFORE UPDATE ON public.maintenance_machines
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER maintenance_tickets_updated BEFORE UPDATE ON public.maintenance_tickets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Linha do tempo do chamado
CREATE OR REPLACE FUNCTION public.maintenance_ticket_timeline() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.maintenance_ticket_events (ticket_id, company_id, status, mensagem, autor_nome)
    VALUES (NEW.id, NEW.company_id, NEW.status, NULL, NEW.solicitante_nome);
  ELSIF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.resposta IS DISTINCT FROM OLD.resposta
     OR NEW.visita_em IS DISTINCT FROM OLD.visita_em THEN
    INSERT INTO public.maintenance_ticket_events (ticket_id, company_id, status, mensagem, autor_nome)
    VALUES (NEW.id, NEW.company_id, NEW.status, NEW.resposta, NEW.atualizado_por_nome);
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.maintenance_ticket_timeline() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER maintenance_tickets_timeline AFTER INSERT OR UPDATE ON public.maintenance_tickets
  FOR EACH ROW EXECUTE FUNCTION public.maintenance_ticket_timeline();

-- Portal público: identifica a empresa atendida pelo link ou pelo QR da máquina
CREATE OR REPLACE FUNCTION public.maintenance_portal_client(_token text, _qr uuid) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid; _company uuid;
BEGIN
  IF _qr IS NOT NULL THEN
    SELECT c.id, c.company_id INTO _id, _company
    FROM public.maintenance_machines m JOIN public.maintenance_clients c ON c.id = m.client_id
    WHERE m.qr_token = _qr AND m.ativo AND c.portal_ativo;
  ELSIF _token IS NOT NULL AND length(_token) BETWEEN 20 AND 64 THEN
    SELECT c.id, c.company_id INTO _id, _company
    FROM public.maintenance_clients c WHERE c.portal_token = _token AND c.portal_ativo;
  END IF;
  IF _id IS NULL THEN RETURN NULL; END IF;
  IF NOT public.company_is_not_blocked(_company) THEN RETURN NULL; END IF;
  IF EXISTS (SELECT 1 FROM public.company_modules
             WHERE company_id = _company AND module_key = 'manutencao' AND is_active = false) THEN
    RETURN NULL;
  END IF;
  RETURN _id;
END $$;
REVOKE EXECUTE ON FUNCTION public.maintenance_portal_client(text, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.maintenance_portal_info(_token text DEFAULT NULL, _qr uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _cid uuid; _c public.maintenance_clients;
BEGIN
  _cid := public.maintenance_portal_client(_token, _qr);
  IF _cid IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO _c FROM public.maintenance_clients WHERE id = _cid;
  RETURN jsonb_build_object(
    'cliente', _c.nome,
    'prestadora', (SELECT name FROM public.companies WHERE id = _c.company_id),
    'maquina', (SELECT jsonb_build_object('id', m.id, 'tag', m.tag, 'nome', m.nome,
                    'local', concat_ws(' · ', nullif(m.setor, ''), nullif(m.local, '')))
                FROM public.maintenance_machines m WHERE _qr IS NOT NULL AND m.qr_token = _qr),
    'maquinas', CASE WHEN _qr IS NOT NULL THEN '[]'::jsonb ELSE COALESCE((
        SELECT jsonb_agg(jsonb_build_object('id', m.id, 'tag', m.tag, 'nome', m.nome,
                 'local', concat_ws(' · ', nullif(m.setor, ''), nullif(m.local, ''))) ORDER BY m.tag)
        FROM public.maintenance_machines m WHERE m.client_id = _cid AND m.ativo), '[]'::jsonb) END
  );
END $$;

CREATE OR REPLACE FUNCTION public.maintenance_portal_open_ticket(
  _token text, _qr uuid, _nome text, _setor text, _machine_id uuid, _problema text, _descricao text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _cid uuid; _company uuid; _mid uuid; _t public.maintenance_tickets;
BEGIN
  _cid := public.maintenance_portal_client(_token, _qr);
  IF _cid IS NULL THEN RAISE EXCEPTION 'Link inválido ou desativado'; END IF;
  _nome := btrim(coalesce(_nome, '')); _setor := btrim(coalesce(_setor, ''));
  _problema := btrim(coalesce(_problema, '')); _descricao := nullif(btrim(coalesce(_descricao, '')), '');
  IF length(_nome) < 2 OR length(_nome) > 80 THEN RAISE EXCEPTION 'Informe seu nome'; END IF;
  IF length(_setor) < 1 OR length(_setor) > 80 THEN RAISE EXCEPTION 'Informe seu setor'; END IF;
  IF length(_problema) < 2 OR length(_problema) > 120 THEN RAISE EXCEPTION 'Informe o problema'; END IF;
  IF _descricao IS NOT NULL AND length(_descricao) > 1000 THEN RAISE EXCEPTION 'Descrição muito longa'; END IF;
  SELECT company_id INTO _company FROM public.maintenance_clients WHERE id = _cid;
  IF _qr IS NOT NULL THEN
    SELECT id INTO _mid FROM public.maintenance_machines WHERE qr_token = _qr;
  ELSIF _machine_id IS NOT NULL THEN
    SELECT id INTO _mid FROM public.maintenance_machines WHERE id = _machine_id AND client_id = _cid AND ativo;
    IF _mid IS NULL THEN RAISE EXCEPTION 'Máquina não encontrada'; END IF;
  END IF;
  INSERT INTO public.maintenance_tickets (company_id, client_id, machine_id, solicitante_nome, solicitante_setor, problema, descricao, origem)
  VALUES (_company, _cid, _mid, _nome, _setor, _problema, _descricao, CASE WHEN _qr IS NOT NULL THEN 'qr' ELSE 'portal' END)
  RETURNING * INTO _t;
  RETURN jsonb_build_object('codigo', _t.codigo, 'tracking', _t.tracking_token);
END $$;

CREATE OR REPLACE FUNCTION public.maintenance_portal_ticket(_tracking text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'codigo', t.codigo, 'status', t.status, 'arquivado', t.arquivado, 'problema', t.problema,
    'tipo_visita', t.tipo_visita, 'visita_em', t.visita_em, 'tecnico', t.tecnico_nome,
    'criado_em', t.created_at, 'atualizado_em', t.updated_at,
    'cliente', c.nome,
    'maquina', (SELECT m.tag || ' — ' || m.nome FROM public.maintenance_machines m WHERE m.id = t.machine_id),
    'eventos', COALESCE((SELECT jsonb_agg(jsonb_build_object('status', e.status, 'mensagem', e.mensagem, 'em', e.created_at) ORDER BY e.created_at)
                         FROM public.maintenance_ticket_events e WHERE e.ticket_id = t.id), '[]'::jsonb)
  )
  FROM public.maintenance_tickets t JOIN public.maintenance_clients c ON c.id = t.client_id
  WHERE length(_tracking) = 32 AND t.tracking_token = _tracking
  LIMIT 1
$$;

REVOKE EXECUTE ON FUNCTION public.maintenance_portal_info(text, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.maintenance_portal_open_ticket(text, uuid, text, text, uuid, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.maintenance_portal_ticket(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.maintenance_portal_info(text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.maintenance_portal_open_ticket(text, uuid, text, text, uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.maintenance_portal_ticket(text) TO anon, authenticated;

-- Assinatura do cliente: uma assinatura para um ou vários registros de PMOC
CREATE OR REPLACE FUNCTION public.pmoc_sign(_record_ids uuid[], _nome text, _cargo text, _image text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _company uuid; _client uuid; _n int; _total int; _sig uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  _total := coalesce(array_length(_record_ids, 1), 0);
  IF _total = 0 OR _total > 500 THEN RAISE EXCEPTION 'Selecione os registros para assinar'; END IF;
  _nome := btrim(coalesce(_nome, ''));
  IF length(_nome) < 2 OR length(_nome) > 120 THEN RAISE EXCEPTION 'Informe o nome de quem assina'; END IF;
  IF _image IS NULL OR _image NOT LIKE 'data:image/%' OR length(_image) > 700000 THEN
    RAISE EXCEPTION 'Assinatura inválida';
  END IF;
  SELECT count(*), min(company_id::text)::uuid, min(client_id::text)::uuid INTO _n, _company, _client
  FROM public.pmoc_records WHERE id = ANY(_record_ids) AND signature_id IS NULL;
  IF _n <> _total THEN RAISE EXCEPTION 'Algum registro não existe ou já foi assinado'; END IF;
  IF EXISTS (SELECT 1 FROM public.pmoc_records WHERE id = ANY(_record_ids)
             AND (company_id <> _company OR client_id <> _client)) THEN
    RAISE EXCEPTION 'Assine os registros de uma empresa atendida por vez';
  END IF;
  IF NOT public.user_can_write_module(_uid, _company, 'manutencao') THEN
    RAISE EXCEPTION 'Sem permissão no módulo Manutenção';
  END IF;
  INSERT INTO public.maintenance_signatures (company_id, client_id, signer_nome, signer_cargo, image_data, created_by, created_by_nome)
  VALUES (_company, _client, _nome, nullif(btrim(coalesce(_cargo, '')), ''), _image, _uid,
          (SELECT nome FROM public.profiles WHERE id = _uid))
  RETURNING id INTO _sig;
  UPDATE public.pmoc_records SET signature_id = _sig WHERE id = ANY(_record_ids);
  RETURN _sig;
END $$;
REVOKE EXECUTE ON FUNCTION public.pmoc_sign(uuid[], text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pmoc_sign(uuid[], text, text, text) TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.maintenance_tickets;
