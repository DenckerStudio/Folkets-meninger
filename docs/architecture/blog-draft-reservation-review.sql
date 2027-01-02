-- REVIEW PROPOSAL ONLY. NOT A SUPABASE MIGRATION. Never execute in production.
-- No public RPC, no grant to service_role, no writer integration, disabled.
-- The private reservation authority belongs in the Supabase application DB,
-- not the CMS Payload database or n8n SQLite. No cross-DB atomic transaction.
BEGIN;
CREATE SCHEMA fm_blog_reservation_review;
REVOKE ALL ON SCHEMA fm_blog_reservation_review FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE fm_blog_reservation_review.control (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  enabled boolean NOT NULL DEFAULT false,
  cutover_day date,
  history_digest text CHECK (history_digest ~ '^[a-f0-9]{64}$'),
  baseline_attempts integer CHECK (baseline_attempts >= 0),
  baseline_drafts integer CHECK (baseline_drafts >= 0),
  max_attempts integer CHECK (max_attempts BETWEEN 1 AND 10000),
  max_drafts integer CHECK (max_drafts BETWEEN 1 AND 10000),
  CHECK (baseline_drafts <= baseline_attempts),
  CHECK (max_drafts <= max_attempts),
  CHECK (NOT enabled OR (cutover_day IS NOT NULL AND history_digest IS NOT NULL
    AND baseline_attempts IS NOT NULL AND baseline_drafts IS NOT NULL
    AND max_attempts IS NOT NULL AND max_drafts IS NOT NULL))
);
INSERT INTO fm_blog_reservation_review.control(singleton) VALUES (true);

-- Conservative import of historical locks. The reviewed importer must map full
-- legacy history exactly (including temporary/recent/failure locks); never
-- discard an alias or clear a lock automatically. No importer/enable script here.
CREATE TABLE fm_blog_reservation_review.legacy_case_locks (
  case_id text PRIMARY KEY CHECK (case_id ~ '^[1-9][0-9]{0,11}$'),
  history_digest text NOT NULL CHECK (history_digest ~ '^[a-f0-9]{64}$')
);
CREATE TABLE fm_blog_reservation_review.attempts (
  request_id uuid PRIMARY KEY,
  case_id text NOT NULL UNIQUE CHECK (case_id ~ '^[1-9][0-9]{0,11}$'),
  event_key text NOT NULL CHECK (event_key IN ('sak:' || case_id, 'sak-forklart:' || case_id)),
  intent_digest text NOT NULL CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  reserved_day date NOT NULL,
  reserved_at timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'reserved' CHECK (state IN
    ('reserved','dispatched','unknown','drafted','duplicate','no_send')),
  updated_at timestamptz NOT NULL,
  last_outcome_day date,
  proof_digest text CHECK (proof_digest ~ '^[a-f0-9]{64}$'),
  CHECK (updated_at >= reserved_at),
  CHECK ((state IN ('drafted','duplicate')) = (proof_digest IS NOT NULL))
);
CREATE INDEX attempts_budget_day ON fm_blog_reservation_review.attempts(reserved_day,last_outcome_day,state);
REVOKE ALL ON ALL TABLES IN SCHEMA fm_blog_reservation_review FROM PUBLIC, anon, authenticated, service_role;

-- Only these exact currently verified aliases are understood. Unsupported
-- hearing or research keys HOLD; adopting such producers requires reviewed
-- canonical grammar and scope before enabling. No normalization of guesses.
CREATE FUNCTION fm_blog_reservation_review.case_id_for_event(p_event text)
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path = pg_catalog AS $$
  SELECT CASE WHEN p_event ~ '^sak(-forklart)?:[1-9][0-9]{0,11}$'
    THEN split_part(p_event, ':', 2) END
$$;

-- Private owner-only reference transaction (not a public RPC). p_at is a test
-- seam only; future authenticated service wrapper MUST supply server DB time,
-- never pass a client-supplied timestamp, digest or activation setting.
-- Lock one control row to serialize ALL case aliases and shared daily budget.
-- At read committed, subsequent statements see commits after lock acquired.
-- Other isolation levels explicitly HOLD; an actual PG multi-session test is
-- still required because local PGlite uses a single connection.
CREATE FUNCTION fm_blog_reservation_review.reserve_at(p_request uuid,p_event text,p_intent text,p_at timestamptz)
RETURNS text LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog AS $$
DECLARE
  c fm_blog_reservation_review.control%ROWTYPE;
  prior fm_blog_reservation_review.attempts%ROWTYPE;
  case_id_value text;
  today date;
  attempts_used bigint;
  drafts_used bigint;
BEGIN
  IF current_setting('transaction_isolation') <> 'read committed' THEN RETURN 'hold_isolation'; END IF;
  SELECT * INTO c FROM fm_blog_reservation_review.control WHERE singleton FOR UPDATE;
  IF NOT FOUND OR NOT c.enabled THEN RETURN 'hold_disabled'; END IF;
  IF EXISTS (SELECT 1 FROM fm_blog_reservation_review.legacy_case_locks l
    WHERE l.history_digest IS DISTINCT FROM c.history_digest) THEN RETURN 'hold_history_mismatch'; END IF;
  case_id_value := fm_blog_reservation_review.case_id_for_event(p_event);
  IF p_request IS NULL OR case_id_value IS NULL OR p_intent IS NULL OR p_intent !~ '^[a-f0-9]{64}$'
    OR p_at IS NULL OR NOT isfinite(p_at) THEN RETURN 'hold_invalid'; END IF;
  today := (p_at AT TIME ZONE 'Europe/Oslo')::date;
  IF today < c.cutover_day OR EXISTS (
    SELECT 1 FROM fm_blog_reservation_review.attempts a WHERE a.reserved_at > p_at OR a.updated_at > p_at
  ) THEN RETURN 'hold_clock'; END IF;
  SELECT * INTO prior FROM fm_blog_reservation_review.attempts WHERE request_id=p_request;
  IF FOUND THEN
    -- A replay is status, never another permission to send HTTP.
    IF prior.event_key=p_event AND prior.intent_digest=p_intent THEN RETURN 'existing_' || prior.state; END IF;
    RETURN 'hold_request_conflict';
  END IF;
  IF EXISTS (SELECT 1 FROM fm_blog_reservation_review.legacy_case_locks l WHERE l.case_id=case_id_value)
    OR EXISTS (SELECT 1 FROM fm_blog_reservation_review.attempts a WHERE a.case_id=case_id_value)
    THEN RETURN 'hold_case_locked'; END IF;
  -- Include today-created or today-resolved reservations and all unresolved
  -- older reservations. Unknown outcomes hold a slot across midnight. Imported
  -- baseline covers only cutover day; pre-cutover in-flight work MUST be drained.
  SELECT count(*),count(*) FILTER (WHERE a.state <> 'no_send')
    INTO attempts_used,drafts_used
    FROM fm_blog_reservation_review.attempts a
    WHERE a.reserved_day=today OR a.last_outcome_day=today
       OR a.state IN ('reserved','dispatched','unknown');
  IF today=c.cutover_day THEN
    attempts_used:=attempts_used+c.baseline_attempts;
    drafts_used:=drafts_used+c.baseline_drafts;
  END IF;
  IF attempts_used>=c.max_attempts OR drafts_used>=c.max_drafts THEN RETURN 'hold_budget'; END IF;
  INSERT INTO fm_blog_reservation_review.attempts(request_id,case_id,event_key,intent_digest,reserved_day,reserved_at,updated_at)
    VALUES(p_request,case_id_value,p_event,p_intent,today,p_at,p_at);
  RETURN 'reserved';
END $$;

-- Persist the dispatch boundary BEFORE the one permitted HTTP send. If crash
-- follows this transition, reserved slot and case lock remain (reconciliation
-- required); no second dispatch even with the same request/digest.
CREATE FUNCTION fm_blog_reservation_review.dispatch_at(p_request uuid,p_intent text,p_at timestamptz)
RETURNS text LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog AS $$
DECLARE c fm_blog_reservation_review.control%ROWTYPE; a fm_blog_reservation_review.attempts%ROWTYPE;
BEGIN
  IF current_setting('transaction_isolation') <> 'read committed' THEN RETURN 'hold_isolation'; END IF;
  SELECT * INTO c FROM fm_blog_reservation_review.control WHERE singleton FOR UPDATE;
  IF NOT FOUND OR NOT c.enabled THEN RETURN 'hold_disabled'; END IF;
  SELECT * INTO a FROM fm_blog_reservation_review.attempts WHERE request_id=p_request;
  IF NOT FOUND OR p_intent IS DISTINCT FROM a.intent_digest OR p_at IS NULL OR NOT isfinite(p_at)
    OR p_at<a.updated_at THEN RETURN 'hold_invalid'; END IF;
  IF a.state <> 'reserved' THEN RETURN 'existing_'||a.state; END IF;
  -- Approval/source/history/novelty revalidation MUST happen in future caller;
  -- five minute reservation expiration and day rollover stop dispatch here.
  IF p_at>a.reserved_at+interval '5 minutes'
    OR (p_at AT TIME ZONE 'Europe/Oslo')::date<>a.reserved_day THEN RETURN 'hold_expired'; END IF;
  UPDATE fm_blog_reservation_review.attempts SET state='dispatched',updated_at=p_at WHERE request_id=p_request;
  RETURN 'dispatch_once';
END $$;

-- Owner-only reconciliation while disabled as well as enabled. The future
-- trusted adapter independently verifies exact receipt-bound CMS readback;
-- this SQL cannot verify off-DB evidence, so proof digest is an audit pointer.
-- A no-send release is possible ONLY before dispatch. After dispatch an
-- uncertain or even apparently absent row cannot automatically free capacity.
CREATE FUNCTION fm_blog_reservation_review.reconcile_at(p_request uuid,p_intent text,p_outcome text,p_proof text,p_at timestamptz)
RETURNS text LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog AS $$
DECLARE a fm_blog_reservation_review.attempts%ROWTYPE;
BEGIN
  IF current_setting('transaction_isolation') <> 'read committed' THEN RETURN 'hold_isolation'; END IF;
  PERFORM 1 FROM fm_blog_reservation_review.control WHERE singleton FOR UPDATE;
  IF NOT FOUND THEN RETURN 'hold_disabled'; END IF;
  SELECT * INTO a FROM fm_blog_reservation_review.attempts WHERE request_id=p_request;
  IF NOT FOUND OR p_intent IS DISTINCT FROM a.intent_digest OR p_at IS NULL OR NOT isfinite(p_at)
    OR p_at<a.updated_at THEN RETURN 'hold_invalid'; END IF;
  IF a.state IN ('drafted','duplicate','no_send') THEN RETURN 'existing_'||a.state; END IF;
  IF NOT (
    (a.state='reserved' AND p_outcome='no_send' AND p_proof IS NULL)
    OR (a.state IN ('dispatched','unknown') AND p_outcome='unknown' AND p_proof IS NULL)
    OR (a.state IN ('dispatched','unknown') AND p_outcome IN ('drafted','duplicate')
      AND p_proof IS NOT NULL AND p_proof ~ '^[a-f0-9]{64}$')
  ) IS TRUE THEN RETURN 'hold_transition'; END IF;
  UPDATE fm_blog_reservation_review.attempts
    SET state=p_outcome,proof_digest=p_proof,updated_at=p_at,
      last_outcome_day=(p_at AT TIME ZONE 'Europe/Oslo')::date
    WHERE request_id=p_request;
  RETURN p_outcome;
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA fm_blog_reservation_review FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
