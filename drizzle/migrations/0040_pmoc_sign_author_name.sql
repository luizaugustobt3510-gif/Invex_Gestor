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
          (SELECT nome FROM public.profiles WHERE user_id = _uid LIMIT 1))
  RETURNING id INTO _sig;
  UPDATE public.pmoc_records SET signature_id = _sig WHERE id = ANY(_record_ids);
  RETURN _sig;
END $$;