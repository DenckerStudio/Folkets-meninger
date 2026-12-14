# PR-merge → Appens fremtid (veikart og endringslogg)

Etter merge leser n8n `Roadmap:` / `Changelog:` (og valgfri `Changelog-tittel:`) i PR-brødteksten
(samme format som `.github/PULL_REQUEST_TEMPLATE.md`) og kaller `ingest_pr_app_future` med
**service_role**.

TypeScript-parser og skip-regel (én kilde): `lib/app-future/pr-fields.ts` —
`shouldSkipChangelog`, `parsePrAppFutureFields`, `deriveChangelogTitle`.

## RPC-signatur (endelig)

```sql
public.ingest_pr_app_future(
  p_pr_number int,
  p_pr_title text,
  p_merged_at timestamptz,
  p_changelog_title text default null,
  p_changelog_body text default null,
  p_roadmap_slugs text[] default '{}',
  p_roadmap_status text default 'done',
  p_publish boolean default false,
  p_source text default 'pr_field',
  p_review_note text default null,
  p_pr_url text default null
) returns jsonb
```

```sql
public.list_app_roadmap_items_for_ingest()
returns table (slug text, title text, status text)
```

Begge er **EXECUTE kun `service_role`**.

### Oppførsel

- **Idempotens:** `idempotency_key = 'pr:' || p_pr_number` for systemrader (`created_by IS NULL`);
  partial unik indeks på `idempotency_key` + `pg_advisory_xact_lock` per PR-nummer.
- **Gjentatt kjøring:** samme innhold → `changelog.action = 'unchanged'` (normalfall).
- **Admin-lås:** rader med `admin_edited_at` (satt av admin-redigering) overskrives ikke av ingest.
- **Publisering:** ingest **publiserer aldri** — `p_publish` ignoreres for publiseringsstatus. Nye og
  oppdaterte PR-rader blir alltid `draft` (eller forblir `postponed` hvis utsatt). Admin publiserer
  via `admin_publish_app_changelog_entry` i admin-hubben.
- **Allerede publisert:** rader med `publication_status = 'published'` endres ikke av ingest.
- **`p_source`:** `pr_field` \| `ai`. Metadata lagres; kilde påvirker ikke auto-publisering (det
  skjer ikke).
- **`p_review_note` / `p_pr_url`:** lagres for admin (hvorfor utkast / lenke til PR).
- **`source_pr_merged_at`:** settes fra `p_merged_at` ved ingest (vises i admin-lista).
- **Veikart:** oppdaterer bare kjente slug-er fra `list_app_roadmap_items_for_ingest()`; status går
  aldri bakover (`done` → `in_progress` blokkeres, rapporteres som `status_blocked: true`).
- **Validering:** ugyldig input → `RAISE` med SQLSTATE `22023` (PostgREST 4xx), ikke feilfelt i 200.

### Returformat (`jsonb`)

```json
{
  "changelog": {
    "id": "uuid eller null",
    "action": "skipped | created | updated | unchanged"
  },
  "roadmap": [
    {
      "slug": "valgomat",
      "found": true,
      "previous_status": "done",
      "status": "done",
      "status_blocked": true
    }
  ]
}
```

## Admin-RPC-er (manuell changelog)

Kun **service_role**; kalles fra `/api/admin/changelog/unpublished` etter `requireAdmin`.

| RPC | Formål |
|-----|--------|
| `admin_list_unpublished_app_changelog_entries` | `draft` og `postponed` |
| `admin_merge_app_changelog_entries` | Slå sammen 2+ id-er til nytt utkast; kilder → `merged` |
| `admin_edit_app_changelog_entry` | Rediger tittel/tekst (kun upublisert) |
| `admin_publish_app_changelog_entry` | Publiser (`published_at = now()`) |
| `admin_discard_app_changelog_entry` | `discarded` (skjult, ikke slettet) |
| `admin_postpone_app_changelog_entry` | `postponed` (+ valgfri `postponed_until`) |
| `admin_list_published_app_changelog_entries` | `published` (admin-visning) |
| `admin_edit_published_app_changelog_entry` | Rediger tittel/tekst på publisert (`published_at` uendret) |
| `admin_unpublish_app_changelog_entry` | `draft` + `unpublished_at`; ingest rører ikke raden |

Sammenslåtte oppføringer lagrer `source_pr_numbers int[]`. Offentlig liste (`list_public_app_changelog_entries`)
viser fortsatt bare `published`.

## PR-felter

| Linje | Format |
|-------|--------|
| `Roadmap:` | `ingen` eller kommaseparerte slug-er (`a-z0-9-`). Valgfritt: `slug -> ferdig\|pagar\|planlagt`. |
| `Changelog-tittel:` | Valgfri tittel (4–80 tegn). |
| `Changelog:` | `skip` eller brukervendt tekst (10–2000 tegn). |

**Changelog-tittel uten egen linje:** første setning i `Changelog:`-teksten, ellers PR-tittel uten
konvensjonelt prefiks (`feat:`, `fix:`, …).

## `shouldSkipChangelog` (n8n speiler denne listen)

Funksjon: `shouldSkipChangelog({ title, branch, files, changelogField })` → `true` hopper over
changelog (og n8n kaller ingest med `p_changelog_* = null`).

Hopp over når **minst én** regel treffer:

1. `changelogField` er `skip` (ignorerer store/små bokstaver).
2. PR-tittel starter med `lokal-ai:` eller `[lokal-ai]`.
3. PR-tittel starter med `docs:`, `chore:`, `ci:` eller `test:`.
4. Branch starter med `lokal-ai/`.
5. **Alle** endrede filer er interne: prefiks `docs/`, `supabase/migrations/`, `supabase/tests/`,
   `e2e/`, `workflows/`, `evals/`, `scripts/`, `.github/`, `app/dashboard/admin/`, `app/api/admin/`,
   eller filer som matcher `*.test.ts(x)` / `*.spec.ts(x)` / `__tests__/`.

## Eksempel-kall (uten nøkler/URL-er)

Produkt-PR (utkast til manuell publisering):

```json
{
  "p_pr_number": 1234,
  "p_pr_title": "Forbedret valgomat",
  "p_merged_at": "2026-12-07T12:00:00Z",
  "p_changelog_title": "Forbedret valgomat",
  "p_changelog_body": "Du ser nå tydeligere hvordan dine svar sammenlignes med partiene på saker du følger.",
  "p_roadmap_slugs": ["valgomat"],
  "p_roadmap_status": "in_progress",
  "p_publish": false,
  "p_source": "pr_field",
  "p_review_note": null,
  "p_pr_url": null
}
```

Skip (intern PR):

```json
{
  "p_pr_number": 99,
  "p_pr_title": "docs: typos",
  "p_merged_at": "2026-12-07T12:00:00Z",
  "p_changelog_title": null,
  "p_changelog_body": null,
  "p_roadmap_slugs": [],
  "p_roadmap_status": "done",
  "p_publish": false,
  "p_source": "pr_field"
}
```

## Systemrader `created_by`

PR-ingest setter `created_by = NULL`. Idempotens for `pr:<n>` via partial unik indeks der
`created_by IS NULL`. Admin-poster beholder `(created_by, idempotency_key)` som før.