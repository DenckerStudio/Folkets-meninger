-- Payload CMS blog posts: argument map snapshot from n8n (for/mot + kildefordeling).
-- No-op when schema payload is absent (local Supabase db-security CI).
-- On shared prod Postgres, apply together with cms/src/migrations/20261215_040000_posts_argument_map.ts.

DO $$
BEGIN
  IF to_regclass('payload.posts') IS NOT NULL THEN
    ALTER TABLE payload.posts
      ADD COLUMN IF NOT EXISTS argument_map jsonb;

    COMMENT ON COLUMN payload.posts.argument_map IS
      'Ukevis øyeblikksbilde av argumenter for/mot fra n8n; vises på publiserte blogginnlegg.';
  END IF;

  IF to_regclass('payload._posts_v') IS NOT NULL THEN
    ALTER TABLE payload._posts_v
      ADD COLUMN IF NOT EXISTS version_argument_map jsonb;
  END IF;
END
$$;