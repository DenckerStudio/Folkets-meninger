-- fm-admin varsler: lagring og per-type preferanser (kun service_role).
-- NOT applied automatically. Apply manually after review.

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  severity text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  url text NULL,
  read_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT admin_notifications_type_check CHECK (
    type IN ('approval', 'blog', 'new_user', 'ops_error', 'newsletter')
  ),
  CONSTRAINT admin_notifications_severity_check CHECK (
    severity IN ('info', 'warning', 'error')
  ),
  CONSTRAINT admin_notifications_title_len CHECK (char_length(title) BETWEEN 1 AND 500),
  CONSTRAINT admin_notifications_body_len CHECK (char_length(body) BETWEEN 1 AND 8000)
);

CREATE INDEX IF NOT EXISTS admin_notifications_created_at_idx
  ON public.admin_notifications (created_at DESC);

CREATE INDEX IF NOT EXISTS admin_notifications_unread_idx
  ON public.admin_notifications (created_at DESC)
  WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS public.admin_notification_preferences (
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  type text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, type),
  CONSTRAINT admin_notification_preferences_type_check CHECK (
    type IN ('approval', 'blog', 'new_user', 'ops_error', 'newsletter')
  )
);

CREATE INDEX IF NOT EXISTS admin_notification_preferences_type_idx
  ON public.admin_notification_preferences (type);

ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notification_preferences ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_notifications FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.admin_notification_preferences FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.admin_notifications TO service_role;
GRANT ALL ON TABLE public.admin_notification_preferences TO service_role;

CREATE TABLE IF NOT EXISTS public.admin_notification_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth_key text NOT NULL,
  user_agent text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT admin_notification_push_subscriptions_endpoint_key UNIQUE (endpoint)
);

CREATE INDEX IF NOT EXISTS admin_notification_push_subscriptions_user_id_idx
  ON public.admin_notification_push_subscriptions (user_id);

ALTER TABLE public.admin_notification_push_subscriptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_notification_push_subscriptions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.admin_notification_push_subscriptions TO service_role;

COMMIT;