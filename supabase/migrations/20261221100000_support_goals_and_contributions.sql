-- Aktivt støttemål + anonyme bidrag (ingen bruker-PII). Service role skriver via Stripe-webhook / admin.

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.support_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  target_amount_nok integer NOT NULL CHECK (target_amount_nok > 0),
  period_start timestamptz NOT NULL DEFAULT now(),
  period_end timestamptz,
  is_active boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT support_goals_period_end_after_start CHECK (
    period_end IS NULL OR period_end > period_start
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS support_goals_one_active_idx
  ON public.support_goals (is_active)
  WHERE is_active = true;

DROP TRIGGER IF EXISTS support_goals_updated_at ON public.support_goals;
CREATE TRIGGER support_goals_updated_at
  BEFORE UPDATE ON public.support_goals
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.support_goals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS support_goals_service ON public.support_goals;
CREATE POLICY support_goals_service ON public.support_goals
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

REVOKE ALL ON TABLE public.support_goals FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.support_goals TO service_role;

CREATE TABLE IF NOT EXISTS public.support_contributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_object_id text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('stemme_plus_subscription', 'one_time_donation')),
  amount_ore integer NOT NULL CHECK (amount_ore >= 0),
  refunded_ore integer NOT NULL DEFAULT 0 CHECK (refunded_ore >= 0),
  currency text NOT NULL DEFAULT 'nok',
  paid_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS support_contributions_paid_at_idx
  ON public.support_contributions (paid_at DESC);

ALTER TABLE public.support_contributions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS support_contributions_service ON public.support_contributions;
CREATE POLICY support_contributions_service ON public.support_contributions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

REVOKE ALL ON TABLE public.support_contributions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.support_contributions TO service_role;

CREATE OR REPLACE FUNCTION public.get_active_support_pool()
RETURNS TABLE (
  goal_id uuid,
  title text,
  description text,
  target_amount_nok integer,
  period_start timestamptz,
  period_end timestamptz,
  raised_nok integer,
  percent numeric,
  remaining_nok integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH active AS (
    SELECT g.*
    FROM public.support_goals g
    WHERE g.is_active = true
    LIMIT 1
  ),
  sums AS (
    SELECT
      a.id AS goal_id,
      COALESCE(
        SUM(GREATEST(c.amount_ore - c.refunded_ore, 0)),
        0
      )::bigint AS raised_ore
    FROM active a
    LEFT JOIN public.support_contributions c
      ON c.paid_at >= a.period_start
      AND (a.period_end IS NULL OR c.paid_at <= a.period_end)
    GROUP BY a.id
  )
  SELECT
    a.id AS goal_id,
    a.title,
    a.description,
    a.target_amount_nok,
    a.period_start,
    a.period_end,
  floor(s.raised_ore / 100.0)::integer AS raised_nok,
  CASE
    WHEN a.target_amount_nok > 0 THEN round((s.raised_ore::numeric / 100.0) / a.target_amount_nok * 100.0, 1)
    ELSE 0::numeric
  END AS percent,
  GREATEST(a.target_amount_nok - floor(s.raised_ore / 100.0)::integer, 0)::integer AS remaining_nok
  FROM active a
  JOIN sums s ON s.goal_id = a.id;
$$;

REVOKE ALL ON FUNCTION public.get_active_support_pool() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_active_support_pool() TO anon, authenticated, service_role;

COMMIT;