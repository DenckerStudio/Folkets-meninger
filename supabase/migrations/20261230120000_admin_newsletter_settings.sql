-- fm-admin ukentlig nyhetsbrev: konfigurerbar avsendelsestid (kun admin-lesing via service_role + RLS).

BEGIN;

SET LOCAL lock_timeout = '4s';

CREATE TABLE IF NOT EXISTS public.admin_newsletter_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  send_hour smallint NOT NULL DEFAULT 15 CHECK (send_hour >= 0 AND send_hour <= 23),
  send_minute smallint NOT NULL DEFAULT 0 CHECK (send_minute >= 0 AND send_minute <= 59),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.admin_newsletter_settings (id, send_hour, send_minute)
VALUES (1, 15, 0)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.admin_newsletter_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS admin_newsletter_settings_admin_select ON public.admin_newsletter_settings;
CREATE POLICY admin_newsletter_settings_admin_select ON public.admin_newsletter_settings
  FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON TABLE public.admin_newsletter_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.admin_newsletter_settings TO service_role;
GRANT SELECT ON TABLE public.admin_newsletter_settings TO authenticated;

DROP TRIGGER IF EXISTS admin_newsletter_settings_updated_at ON public.admin_newsletter_settings;
CREATE TRIGGER admin_newsletter_settings_updated_at
  BEFORE UPDATE ON public.admin_newsletter_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

COMMIT;