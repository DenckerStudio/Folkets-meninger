import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres';

/** Interessscore på bloggutkast (redaksjonell innsikt / drift rescoring). */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload"."posts"
      ADD COLUMN IF NOT EXISTS "review_interest_score" numeric,
      ADD COLUMN IF NOT EXISTS "review_interest_rationale" varchar,
      ADD COLUMN IF NOT EXISTS "review_interest_scored_at" timestamp(3) with time zone,
      ADD COLUMN IF NOT EXISTS "review_interest_ai_used" boolean DEFAULT false;

    ALTER TABLE "payload"."_posts_v"
      ADD COLUMN IF NOT EXISTS "version_review_interest_score" numeric,
      ADD COLUMN IF NOT EXISTS "version_review_interest_rationale" varchar,
      ADD COLUMN IF NOT EXISTS "version_review_interest_scored_at" timestamp(3) with time zone,
      ADD COLUMN IF NOT EXISTS "version_review_interest_ai_used" boolean DEFAULT false;
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload"."posts"
      DROP COLUMN IF EXISTS "review_interest_score",
      DROP COLUMN IF EXISTS "review_interest_rationale",
      DROP COLUMN IF EXISTS "review_interest_scored_at",
      DROP COLUMN IF EXISTS "review_interest_ai_used";

    ALTER TABLE "payload"."_posts_v"
      DROP COLUMN IF EXISTS "version_review_interest_score",
      DROP COLUMN IF EXISTS "version_review_interest_rationale",
      DROP COLUMN IF EXISTS "version_review_interest_scored_at",
      DROP COLUMN IF EXISTS "version_review_interest_ai_used";
  `);
}