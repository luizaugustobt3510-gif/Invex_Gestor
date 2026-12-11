CREATE OR REPLACE FUNCTION public.maintenance_chain_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _c uuid; _mc uuid; _mcl uuid;
BEGIN
  SELECT company_id INTO _c FROM public.maintenance_clients WHERE id = NEW.client_id;
  IF _c IS NULL OR _c <> NEW.company_id THEN
    RAISE EXCEPTION 'Empresa atendida não pertence a esta empresa';
  END IF;
  IF TG_TABLE_NAME IN ('maintenance_tickets','pmoc_records') THEN
    IF NEW.machine_id IS NOT NULL THEN
      SELECT company_id, client_id INTO _mc, _mcl FROM public.maintenance_machines WHERE id = NEW.machine_id;
      IF _mc IS NULL OR _mc <> NEW.company_id OR _mcl <> NEW.client_id THEN
        RAISE EXCEPTION 'Máquina não pertence a esta empresa atendida';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;