import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres';

/**
 * Blog post live updates (separate collection, versioned).
 * Apply manually in prod via Coolify Expert (additive).
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE "payload"."enum_post_updates_visibility" AS ENUM('visible', 'hidden');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    DO $$ BEGIN
      CREATE TYPE "payload"."enum_post_updates_status" AS ENUM('draft', 'published');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    DO $$ BEGIN
      CREATE TYPE "payload"."enum__post_updates_v_version_visibility" AS ENUM('visible', 'hidden');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    DO $$ BEGIN
      CREATE TYPE "payload"."enum__post_updates_v_version_status" AS ENUM('draft', 'published');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    CREATE TABLE IF NOT EXISTS "payload"."post_updates_sources" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "label" varchar,
      "url" varchar
    );

    CREATE TABLE IF NOT EXISTS "payload"."post_updates" (
      "id" serial PRIMARY KEY NOT NULL,
      "post_id" integer NOT NULL,
      "event_key" varchar NOT NULL,
      "event_id" varchar NOT NULL,
      "update_date" timestamp(3) with time zone,
      "body_markdown" varchar,
      "source_corpus" varchar,
      "match_evidence" jsonb,
      "fact_receipt" varchar,
      "visibility" "payload"."enum_post_updates_visibility" DEFAULT 'visible',
      "published_at" timestamp(3) with time zone,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "_status" "payload"."enum_post_updates_status" DEFAULT 'draft'
    );

    CREATE UNIQUE INDEX IF NOT EXISTS "post_updates_event_key_idx"
      ON "payload"."post_updates" ("event_key");

    CREATE INDEX IF NOT EXISTS "post_updates_post_idx"
      ON "payload"."post_updates" ("post_id");

    CREATE TABLE IF NOT EXISTS "payload"."_post_updates_v_version_sources" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "label" varchar,
      "url" varchar,
      "_uuid" varchar
    );

    CREATE TABLE IF NOT EXISTS "payload"."_post_updates_v" (
      "id" serial PRIMARY KEY NOT NULL,
      "parent_id" integer,
      "version_post_id" integer,
      "version_event_key" varchar,
      "version_event_id" varchar,
      "version_update_date" timestamp(3) with time zone,
      "version_body_markdown" varchar,
      "version_source_corpus" varchar,
      "version_match_evidence" jsonb,
      "version_fact_receipt" varchar,
      "version_visibility" "payload"."enum__post_updates_v_version_visibility" DEFAULT 'visible',
      "version_published_at" timestamp(3) with time zone,
      "version_updated_at" timestamp(3) with time zone,
      "version_created_at" timestamp(3) with time zone,
      "version__status" "payload"."enum__post_updates_v_version_status" DEFAULT 'draft',
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "latest" boolean,
      "autosave" boolean
    );

    ALTER TABLE "payload"."post_updates_sources"
      DROP CONSTRAINT IF EXISTS "post_updates_sources_parent_id_fk";
    ALTER TABLE "payload"."post_updates_sources"
      ADD CONSTRAINT "post_updates_sources_parent_id_fk"
      FOREIGN KEY ("_parent_id") REFERENCES "payload"."post_updates"("id")
      ON DELETE cascade ON UPDATE no action;

    ALTER TABLE "payload"."post_updates"
      DROP CONSTRAINT IF EXISTS "post_updates_post_id_posts_id_fk";
    ALTER TABLE "payload"."post_updates"
      ADD CONSTRAINT "post_updates_post_id_posts_id_fk"
      FOREIGN KEY ("post_id") REFERENCES "payload"."posts"("id")
      ON DELETE cascade ON UPDATE no action;

    ALTER TABLE "payload"."payload_locked_documents_rels"
      ADD COLUMN IF NOT EXISTS "post_updates_id" integer;

    ALTER TABLE "payload"."_post_updates_v"
      ADD COLUMN IF NOT EXISTS "version_post_id" integer;

    ALTER TABLE "payload"."_post_updates_v_version_sources"
      DROP CONSTRAINT IF EXISTS "_post_updates_v_version_sources_parent_id_fk";
    ALTER TABLE "payload"."_post_updates_v_version_sources"
      ADD CONSTRAINT "_post_updates_v_version_sources_parent_id_fk"
      FOREIGN KEY ("_parent_id") REFERENCES "payload"."_post_updates_v"("id")
      ON DELETE cascade ON UPDATE no action;

    ALTER TABLE "payload"."_post_updates_v"
      DROP CONSTRAINT IF EXISTS "_post_updates_v_parent_id_post_updates_id_fk";
    ALTER TABLE "payload"."_post_updates_v"
      ADD CONSTRAINT "_post_updates_v_parent_id_post_updates_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "payload"."post_updates"("id")
      ON DELETE set null ON UPDATE no action;

    ALTER TABLE "payload"."_post_updates_v"
      DROP CONSTRAINT IF EXISTS "_post_updates_v_version_post_id_posts_id_fk";
    ALTER TABLE "payload"."_post_updates_v"
      ADD CONSTRAINT "_post_updates_v_version_post_id_posts_id_fk"
      FOREIGN KEY ("version_post_id") REFERENCES "payload"."posts"("id")
      ON DELETE set null ON UPDATE no action;

    ALTER TABLE "payload"."payload_locked_documents_rels"
      DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_post_updates_fk";
    ALTER TABLE "payload"."payload_locked_documents_rels"
      ADD CONSTRAINT "payload_locked_documents_rels_post_updates_fk"
      FOREIGN KEY ("post_updates_id") REFERENCES "payload"."post_updates"("id")
      ON DELETE cascade ON UPDATE no action;

    CREATE INDEX IF NOT EXISTS "_post_updates_v_version_post_idx"
      ON "payload"."_post_updates_v" ("version_post_id");

    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_post_updates_id_idx"
      ON "payload"."payload_locked_documents_rels" ("post_updates_id");

    CREATE INDEX IF NOT EXISTS "post_updates_updated_at_idx"
      ON "payload"."post_updates" ("updated_at");
    CREATE INDEX IF NOT EXISTS "post_updates_created_at_idx"
      ON "payload"."post_updates" ("created_at");
    CREATE INDEX IF NOT EXISTS "post_updates__status_idx"
      ON "payload"."post_updates" ("_status");
    CREATE INDEX IF NOT EXISTS "post_updates_visibility_idx"
      ON "payload"."post_updates" ("visibility");
    CREATE INDEX IF NOT EXISTS "post_updates_event_id_idx"
      ON "payload"."post_updates" ("event_id");
    CREATE INDEX IF NOT EXISTS "_post_updates_v_parent_idx"
      ON "payload"."_post_updates_v" ("parent_id");
    CREATE INDEX IF NOT EXISTS "_post_updates_v_version_version_update_date_idx"
      ON "payload"."_post_updates_v" ("version_update_date");
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_post_updates_fk";
    DROP INDEX IF EXISTS "payload"."payload_locked_documents_rels_post_updates_id_idx";
    ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN IF EXISTS "post_updates_id";

    DROP TABLE IF EXISTS "payload"."_post_updates_v_version_sources";
    DROP TABLE IF EXISTS "payload"."_post_updates_v";
    DROP TABLE IF EXISTS "payload"."post_updates_sources";
    DROP TABLE IF EXISTS "payload"."post_updates";
    DROP TYPE IF EXISTS "payload"."enum__post_updates_v_version_status";
    DROP TYPE IF EXISTS "payload"."enum__post_updates_v_version_visibility";
    DROP TYPE IF EXISTS "payload"."enum_post_updates_status";
    DROP TYPE IF EXISTS "payload"."enum_post_updates_visibility";
  `);
}