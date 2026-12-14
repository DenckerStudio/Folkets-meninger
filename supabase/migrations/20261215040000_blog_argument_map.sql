-- Payload CMS blog posts: argument map snapshot from n8n (for/mot + kildefordeling).
-- Applied manually on shared Postgres (same DB as fm-cms). See cms/src/migrations/20261215_040000_posts_argument_map.ts.

ALTER TABLE payload.posts
  ADD COLUMN IF NOT EXISTS argument_map jsonb;

ALTER TABLE payload._posts_v
  ADD COLUMN IF NOT EXISTS version_argument_map jsonb;

COMMENT ON COLUMN payload.posts.argument_map IS
  'Ukevis øyeblikksbilde av argumenter for/mot fra n8n; vises på publiserte blogginnlegg.';