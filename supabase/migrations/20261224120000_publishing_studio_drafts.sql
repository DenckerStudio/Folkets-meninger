-- Publiseringsstudio (fm-admin): SoMe- og nyhetsbrev-utkast — kun manuell godkjenning, aldri auto-send.

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- publishing_some_drafts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.publishing_some_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL,
  workflow_status text NOT NULL DEFAULT 'draft',
  body_text text NOT NULL DEFAULT '',
  link_url text,
  hashtags text[] NOT NULL DEFAULT '{}'::text[],
  related_kind text,
  related_id text,
  related_title text,
  scheduled_at timestamptz,
  postiz_draft_ref text,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT publishing_some_drafts_channel_check CHECK (
    channel IN ('x', 'bluesky', 'facebook', 'linkedin')
  ),
  CONSTRAINT publishing_some_drafts_workflow_status_check CHECK (
    workflow_status IN ('draft', 'scheduled')
  ),
  CONSTRAINT publishing_some_drafts_related_kind_check CHECK (
    related_kind IS NULL OR related_kind IN ('blog', 'sak')
  )
);

CREATE INDEX IF NOT EXISTS publishing_some_drafts_status_updated_idx
  ON public.publishing_some_drafts (workflow_status, updated_at DESC);

CREATE INDEX IF NOT EXISTS publishing_some_drafts_related_idx
  ON public.publishing_some_drafts (related_kind, related_id)
  WHERE related_id IS NOT NULL;

ALTER TABLE public.publishing_some_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS publishing_some_drafts_admin_select ON public.publishing_some_drafts;
CREATE POLICY publishing_some_drafts_admin_select ON public.publishing_some_drafts
  FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON TABLE public.publishing_some_drafts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.publishing_some_drafts TO service_role;
GRANT SELECT ON TABLE public.publishing_some_drafts TO authenticated;

DROP TRIGGER IF EXISTS publishing_some_drafts_updated_at ON public.publishing_some_drafts;
CREATE TRIGGER publishing_some_drafts_updated_at
  BEFORE UPDATE ON public.publishing_some_drafts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- publishing_newsletter_drafts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.publishing_newsletter_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_status text NOT NULL DEFAULT 'draft',
  subject text NOT NULL DEFAULT '',
  preheader text NOT NULL DEFAULT '',
  intro_text text NOT NULL DEFAULT '',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  scheduled_at timestamptz,
  listmonk_campaign_ref text,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT publishing_newsletter_drafts_workflow_status_check CHECK (
    workflow_status IN ('draft', 'scheduled')
  )
);

CREATE INDEX IF NOT EXISTS publishing_newsletter_drafts_status_updated_idx
  ON public.publishing_newsletter_drafts (workflow_status, updated_at DESC);

ALTER TABLE public.publishing_newsletter_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS publishing_newsletter_drafts_admin_select ON public.publishing_newsletter_drafts;
CREATE POLICY publishing_newsletter_drafts_admin_select ON public.publishing_newsletter_drafts
  FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON TABLE public.publishing_newsletter_drafts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.publishing_newsletter_drafts TO service_role;
GRANT SELECT ON TABLE public.publishing_newsletter_drafts TO authenticated;

DROP TRIGGER IF EXISTS publishing_newsletter_drafts_updated_at ON public.publishing_newsletter_drafts;
CREATE TRIGGER publishing_newsletter_drafts_updated_at
  BEFORE UPDATE ON public.publishing_newsletter_drafts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

COMMIT;