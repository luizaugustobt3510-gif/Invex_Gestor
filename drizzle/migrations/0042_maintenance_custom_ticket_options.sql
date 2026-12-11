ALTER TABLE public.maintenance_clients ADD COLUMN ticket_options text[] NOT NULL DEFAULT '{}'::text[];
ALTER TABLE public.maintenance_clients ADD CONSTRAINT maintenance_ticket_options_limit CHECK (cardinality(ticket_options) <= 30);
CREATE OR REPLACE FUNCTION public.maintenance_portal_info(_token text DEFAULT NULL::text, _qr uuid DEFAULT NULL::uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE _cid uuid; _c public.maintenance_clients;
BEGIN
  _cid := public.maintenance_portal_client(_token, _qr);
  IF _cid IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO _c FROM public.maintenance_clients WHERE id = _cid;
  RETURN jsonb_build_object(
    'cliente', _c.nome,
    'prestadora', (SELECT name FROM public.companies WHERE id = _c.company_id),
    'opcoes', to_jsonb(_c.ticket_options),
    'maquina', (SELECT jsonb_build_object('id', m.id, 'tag', m.tag, 'nome', m.nome,
                    'local', concat_ws(' · ', nullif(m.setor, ''), nullif(m.local, '')))
                FROM public.maintenance_machines m WHERE _qr IS NOT NULL AND m.qr_token = _qr),
    'maquinas', CASE WHEN _qr IS NOT NULL THEN '[]'::jsonb ELSE COALESCE((
        SELECT jsonb_agg(jsonb_build_object('id', m.id, 'tag', m.tag, 'nome', m.nome,
                 'local', concat_ws(' · ', nullif(m.setor, ''), nullif(m.local, ''))) ORDER BY m.tag)
        FROM public.maintenance_machines m WHERE m.client_id = _cid AND m.ativo), '[]'::jsonb) END
  );
END $function$;