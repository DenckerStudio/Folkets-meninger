-- Publiseringsjobb: husker «Publiser nå» for retry (idempotent jobb-rad).

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.publishing_some_publish_jobs
  ADD COLUMN IF NOT EXISTS publish_now boolean NOT NULL DEFAULT false;

COMMIT;