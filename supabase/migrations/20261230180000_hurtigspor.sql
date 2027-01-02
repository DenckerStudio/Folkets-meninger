-- fm-admin «Hurtigspor»: primærkilde → kort nyhetspost (blogg + SoMe), skygge-modus som standard.

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.hurtigspor_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  shadow_mode boolean NOT NULL DEFAULT true,
  kill_switch boolean NOT NULL DEFAULT false,
  last_digest_notified_on date,
  hold_minutes int NOT NULL DEFAULT 15 CHECK (hold_minutes >= 0 AND hold_minutes <= 1440),
  daily_cap int NOT NULL DEFAULT 4 CHECK (daily_cap >= 0 AND daily_cap <= 50),
  quiet_start_local time NOT NULL DEFAULT '23:00',
  quiet_end_local time NOT NULL DEFAULT '06:30',
  poll_interval_minutes int NOT NULL DEFAULT 5 CHECK (poll_interval_minutes >= 1 AND poll_interval_minutes <= 120),
  source_allowlist jsonb NOT NULL DEFAULT '["regjeringen_rss","lovdata","stortinget"]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.hurtigspor_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.hurtigspor_source_cursors (
  source_key text PRIMARY KEY,
  cursor_value text,
  last_polled_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hurtigspor_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pipeline_state text NOT NULL DEFAULT 'detected',
  event_kind text NOT NULL,
  triggering_source text NOT NULL,
  dedupe_key text NOT NULL,
  source_document jsonb NOT NULL,
  matched_dedupe_sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  generated_content jsonb,
  internal_fact_receipt jsonb NOT NULL DEFAULT '{}'::jsonb,
  link_checks jsonb,
  held_until timestamptz,
  shadow_run boolean NOT NULL DEFAULT true,
  stop_requested boolean NOT NULL DEFAULT false,
  publish_lock_token uuid,
  published_at timestamptz,
  cms_post_id text,
  cms_slug text,
  blog_public_url text,
  postiz_refs jsonb,
  failure_reason text,
  skip_reason text,
  media_benchmarks jsonb,
  earliest_detected_at timestamptz NOT NULL DEFAULT now(),
  state_log jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hurtigspor_items_pipeline_state_check CHECK (
    pipeline_state IN (
      'detected',
      'generated',
      'checks_passed',
      'held',
      'published',
      'stopped',
      'failed',
      'draft'
    )
  ),
  CONSTRAINT hurtigspor_items_event_kind_check CHECK (
    event_kind IN ('lov_vedtatt', 'lov_ikrafttredelse', 'ferdig_votering')
  ),
  CONSTRAINT hurtigspor_items_triggering_source_check CHECK (
    triggering_source IN ('regjeringen_rss', 'lovdata', 'stortinget')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS hurtigspor_items_dedupe_key_uq
  ON public.hurtigspor_items (dedupe_key)
  WHERE pipeline_state NOT IN ('stopped', 'failed');

CREATE INDEX IF NOT EXISTS hurtigspor_items_state_held_idx
  ON public.hurtigspor_items (pipeline_state, held_until)
  WHERE pipeline_state = 'held';

CREATE INDEX IF NOT EXISTS hurtigspor_items_created_idx
  ON public.hurtigspor_items (created_at DESC);

ALTER TABLE public.hurtigspor_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hurtigspor_source_cursors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hurtigspor_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hurtigspor_settings_admin_select ON public.hurtigspor_settings;
CREATE POLICY hurtigspor_settings_admin_select ON public.hurtigspor_settings
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS hurtigspor_source_cursors_admin_select ON public.hurtigspor_source_cursors;
CREATE POLICY hurtigspor_source_cursors_admin_select ON public.hurtigspor_source_cursors
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS hurtigspor_items_admin_select ON public.hurtigspor_items;
CREATE POLICY hurtigspor_items_admin_select ON public.hurtigspor_items
  FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON TABLE public.hurtigspor_settings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.hurtigspor_source_cursors FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.hurtigspor_items FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.hurtigspor_settings TO service_role;
GRANT ALL ON TABLE public.hurtigspor_source_cursors TO service_role;
GRANT ALL ON TABLE public.hurtigspor_items TO service_role;

GRANT SELECT ON TABLE public.hurtigspor_settings TO authenticated;
GRANT SELECT ON TABLE public.hurtigspor_source_cursors TO authenticated;
GRANT SELECT ON TABLE public.hurtigspor_items TO authenticated;

DROP TRIGGER IF EXISTS hurtigspor_settings_updated_at ON public.hurtigspor_settings;
CREATE TRIGGER hurtigspor_settings_updated_at
  BEFORE UPDATE ON public.hurtigspor_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS hurtigspor_source_cursors_updated_at ON public.hurtigspor_source_cursors;
CREATE TRIGGER hurtigspor_source_cursors_updated_at
  BEFORE UPDATE ON public.hurtigspor_source_cursors
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS hurtigspor_items_updated_at ON public.hurtigspor_items;
CREATE TRIGGER hurtigspor_items_updated_at
  BEFORE UPDATE ON public.hurtigspor_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

COMMIT;