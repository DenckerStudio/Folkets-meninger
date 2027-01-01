-- DESIGN REVIEW ONLY. NOT A SUPABASE MIGRATION. DO NOT EXECUTE IN PRODUCTION.
-- Prototype DDL for local synthetic review only; deliberate ROLLBACK at the end.
-- No integration with public.cast_poll_vote, publication, consent or cron exists yet.
-- Future migration must be separately reviewed against production catalogs and tested
-- on an isolated restored backup; table ownership/grants and existing namespaces verified.

BEGIN;

-- BEGIN REVIEW-ONLY DDL (local PGlite fixture extracts this bounded section)
CREATE SCHEMA IF NOT EXISTS private;

-- Only reviewed, immutable versions. Draft authoring can stay in the existing
-- editorial review queue. The future approval RPC alone inserts validated banks.
CREATE TABLE private.poll_knowledge_versions (
    version_id uuid PRIMARY KEY,
    poll_id uuid NOT NULL REFERENCES public.polls(id) ON DELETE CASCADE,
    version_number integer NOT NULL CHECK (version_number > 0),
    poll_snapshot jsonb NOT NULL CHECK (
      jsonb_typeof(poll_snapshot) = 'object'
      AND coalesce(poll_snapshot->>'track','') = 'stortinget'
      AND coalesce(poll_snapshot->>'stortingetIssueId','') ~ '^[1-9][0-9]{0,11}$'
    ),
    poll_content_hash text NOT NULL CHECK (poll_content_hash ~ '^[a-f0-9]{64}$'),
    question_bank jsonb NOT NULL CHECK (
      jsonb_typeof(question_bank) = 'array' AND jsonb_array_length(question_bank) = 3
    ),
    source_manifest jsonb NOT NULL CHECK (
      jsonb_typeof(source_manifest) = 'array' AND jsonb_array_length(source_manifest) BETWEEN 1 AND 8
    ),
    bank_hash text NOT NULL CHECK (bank_hash ~ '^[a-f0-9]{64}$'),
    reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at timestamptz NOT NULL,
    review_checks jsonb NOT NULL CHECK (jsonb_typeof(review_checks) = 'object'),
    UNIQUE (poll_id, version_number),
    UNIQUE (poll_id, version_id)
);

-- Absence means legacy only. A row is inserted during explicit approved activation
-- in the SAME transaction as opening a never-voted draft. No public write path.
-- Future lifecycle functions permanently retain the row (except poll deletion);
-- interrupt a faulty gate with 'suspended' (fail closed), never delete to bypass it.
CREATE TABLE private.poll_knowledge_gates (
    poll_id uuid PRIMARY KEY REFERENCES public.polls(id) ON DELETE CASCADE,
    version_id uuid NOT NULL,
    state text NOT NULL DEFAULT 'required' CHECK (state IN ('required','suspended')),
    activated_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (poll_id, version_id) REFERENCES private.poll_knowledge_versions(poll_id, version_id),
    UNIQUE (poll_id, version_id)
);

-- No answers, score, vote choice, IP, device/session identifiers, attempt count,
-- inferred affiliation, points, or result history. Short-lived completion only.
-- Pair FK prevents a receipt for another poll/version or an unactivated version.
CREATE TABLE private.poll_knowledge_pass_receipts (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    poll_id uuid NOT NULL,
    version_id uuid NOT NULL,
    passed_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    CHECK (expires_at > passed_at AND expires_at <= passed_at + interval '24 hours'),
    PRIMARY KEY (user_id, poll_id, version_id),
    FOREIGN KEY (poll_id, version_id) REFERENCES private.poll_knowledge_gates(poll_id, version_id) ON DELETE CASCADE
);

CREATE INDEX poll_knowledge_pass_expiry_idx ON private.poll_knowledge_pass_receipts(expires_at);

-- Tables intentionally have no permissive policies and no direct app-role grants.
-- Future narrowly scoped SECURITY DEFINER RPCs own all reads/writes and must
-- revoke PUBLIC/anon/authenticated execute, granting only service_role.
ALTER TABLE private.poll_knowledge_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.poll_knowledge_gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.poll_knowledge_pass_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.poll_knowledge_versions, private.poll_knowledge_gates,
    private.poll_knowledge_pass_receipts FROM PUBLIC, anon, authenticated, service_role;
-- END REVIEW-ONLY DDL

ROLLBACK;
