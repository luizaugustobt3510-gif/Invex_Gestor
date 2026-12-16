REVOKE ALL ON TABLE public.personal_active_sessions FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.personal_active_sessions FROM authenticated;
GRANT SELECT ON TABLE public.personal_active_sessions TO authenticated;