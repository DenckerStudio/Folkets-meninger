import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres';

/** Snapshot of for/mot argument frequency from n8n blog drafts. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload"."posts"
      ADD COLUMN IF NOT EXISTS "argument_map" jsonb;

    ALTER TABLE "payload"."_posts_v"
      ADD COLUMN IF NOT EXISTS "version_argument_map" jsonb;
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload"."posts"
      DROP COLUMN IF EXISTS "argument_map";

    ALTER TABLE "payload"."_posts_v"
      DROP COLUMN IF EXISTS "version_argument_map";
  `);
}