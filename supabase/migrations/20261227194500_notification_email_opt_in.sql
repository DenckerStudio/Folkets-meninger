-- Explicit e-mail opt-in for logged-in free users when Stemme+ is paused.
-- NOT applied automatically. Tier rules also enforced in API and cron.

ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS notification_email_opt_in boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.notification_preferences.notification_email_opt_in IS
  'User saved e-post varslingsvalg (required for free-tier e-mail while Stemme+ is paused).';