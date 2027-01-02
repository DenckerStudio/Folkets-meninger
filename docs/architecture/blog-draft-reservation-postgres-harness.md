# FM-8 reservation review — actual independent PostgreSQL harness

This is a review-only PR workflow, not deployment, application route, real CMS draft or migration. Applies the proposed SQL from docs/architecture/blog-draft-reservation-review.sql to its own fresh ephemeral GitHub Actions PostgreSQL 16 service only. Base #708 87d65f2a478be26de0de7b53929f6a5b6b4082cf / 8ad31c8412753b915d1adb32b8d47f3559eb00aa plus exact three-path review proposal tree 5f09d23b6181df38627236eb2d0f0ad78f8724a5. SQL unchanged and outside active migrations.

## Execution
Dedicated workflow .github/workflows/fm8-blog-reservation-review.yml runs on pull_request only, never pull_request_target, push or deploy. Path-filtered, read-only repository permissions, checkout credentials not persisted, existing actions/checkout@v4 and setup-node@v4 pattern, PostgreSQL image postgres:16 consistent with existing CI. No repo secrets; non-secret fixture password and run-specific synthetic database name. No application environment setup, external service calls, model calls or secret-bearing artifact uploads.

Job isolated-postgres-reservation-review runs npm ci --ignore-scripts and then:

    node scripts/test-blog-draft-reservation-postgres.mjs

Script rejects absence of GitHub Actions PR context before connection, accepts no DB URL/host/port credentials from runtime environment, explicitly uses 127.0.0.1:54329 with exact fixture user/password and run_id/run_attempt DB name, checks actual DB, user, database owner, major version and isolation before work. First connection checks no other non-system schema, existing Supabase-like roles or public relations, aborts rather than modifying an existing dataset. Test creates roles and applies review SQL to ephemeral service, never production migrations. GitHub service tears it down with job. No real CMS. Do not run by spoofing CI variables or pointing local port forward to another database.

## What test demonstrates if CI passes

Separate PostgreSQL connections with distinct backend PIDs, autocommit READ COMMITTED except explicit controlled transactions. Observer confirms contender genuinely blocked on first backend via pg_blocking_pids before commit/rollback/disconnect. No sleep-only assertion or single-connection Promise ordering masquerading as concurrency. Per-client statement/lock timeouts, bounded block polling and job timeout.

- Fresh db and disabled by default; anon/authenticated/service_role cannot execute owner-only functions or read/modify private tables. Unsupported aliases and legacy locks hold.
- Same-case different alias and different cases competing for final shared daily slot admit one.
- Concurrent same request/digest gets one reserve; conflicting digest held; concurrent dispatch calls produce a single dispatch_once.
- Rollback and connection termination with uncommitted reservation permit blocked contender; persisted committed dispatch remains after replacement, no second dispatch.
- Disable winning vs reserve/dispatch causes hold; reverse dispatch first then disable retains outcome for readback and no more sends.
- Unknown reservation blocks next Oslo day capacity, exact terminal proof consumes current day, backward clock held, later date can use budget, no-send preserves attempt. Repeatable-read holds.

Direct verification of PostgreSQL row-lock serialization and durability across client connection replacement, NOT PostgreSQL process/host crash, distributed cross-DB atomicity, actual n8n/CMS producers, historical importer, auth/approval facade, exact receipt readback or full cutover. Current proposal only understands verified case aliases; hearing and other producer grammar/coordination must be designed/tested before activation. No production write authority granted by test success. Server restart/crash durability exercise and isolated CMS integration (lost response after commit, main+version constraints, exact draft readback) additionally required before activation.

Local environment has no PostgreSQL/Docker binary or dedicated ephemeral service. Local verification script parse/lint, fail-closed outside PR CI context and workflow YAML structure only; actual independent PG test must pass dedicated job on exact patch head before reporting success. Previous PGlite serialized fixture is not proof of this gate.
