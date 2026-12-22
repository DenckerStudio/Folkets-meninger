import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres';

/** Internal n8n fact-receipt note on blog drafts (admin only). */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload"."posts"
      ADD COLUMN IF NOT EXISTS "review_fact_receipt" varchar;

    ALTER TABLE "payload"."_posts_v"
      ADD COLUMN IF NOT EXISTS "version_review_fact_receipt" varchar;
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload"."posts"
      DROP COLUMN IF EXISTS "review_fact_receipt";

    ALTER TABLE "payload"."_posts_v"
      DROP COLUMN IF EXISTS "version_review_fact_receipt";
  `);
}