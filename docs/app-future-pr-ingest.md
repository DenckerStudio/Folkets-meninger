# PR-merge → Appens fremtid (veikart og endringslogg)

Etter merge leser n8n `Roadmap:`- og `Changelog:`-linjene i PR-brødteksten (samme format som
`.github/PULL_REQUEST_TEMPLATE.md`) og kaller `ingest_pr_app_future` med **service_role**.

TypeScript-parser (gjenbrukes i CI og n8n): `lib/app-future/pr-fields.ts`.

## PR-felter

| Linje | Format |
|-------|--------|
| `Roadmap:` | `ingen` eller kommaseparerte slug-er (`a-z0-9-`). Valgfritt: `slug -> ferdig\|pagar\|planlagt` (standard `ferdig` ved merge). |
| `Changelog:` | `skip` eller brukervendt tekst på bokmål (10–2000 tegn). Publiseres automatisk ved merge når ikke `skip`. |

Titler som starter med `[lokal-ai]` tolkes som `Roadmap: ingen` og `Changelog: skip`.

Kjente veikart-slug-er (etter backfill): `valgomat`, `valglofter`, `lokale-saker`, `apen-innsikt`.

## RPC-signatur

```sql
public.ingest_pr_app_future(
  p_pr_number int,
  p_pr_title text,
  p_merged_at timestamptz,
  p_changelog_title text default null,
  p_changelog_body text default null,
  p_roadmap_slugs text[] default '{}',
  p_roadmap_status text default 'done',
  p_publish boolean default true
) returns jsonb
```

- **EXECUTE:** kun `service_role`
- **Idempotens:** `idempotency_key = 'pr:' || p_pr_number` på endringslogg-rader med `created_by IS NULL`
- **Changelog:** `p_changelog_body IS NULL` (eller tittel null) → ingen rad; `action: skipped`
- **Veikart:** oppdaterer bare eksisterende slug-er; oppretter aldri nye punkter
- **`p_roadmap_status`:** `planned` \| `in_progress` \| `done` — én status for alle slug-er i `p_roadmap_slugs` per kall (grupper i n8n om ulike status per slug)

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
      "previous_status": "planned",
      "status": "done"
    },
    {
      "slug": "ukjent",
      "found": false,
      "previous_status": null,
      "status": null
    }
  ]
}
```

## Eksempel (n8n / PostgREST-stil)

Request body (uten nøkler eller miljø-URL):

```json
{
  "p_pr_number": 1234,
  "p_pr_title": "Forbedret valgomat",
  "p_merged_at": "2026-12-07T12:00:00Z",
  "p_changelog_title": "Forbedret valgomat",
  "p_changelog_body": "Du ser nå tydeligere hvordan dine svar sammenlignes med partiene på saker du følger.",
  "p_roadmap_slugs": ["valgomat"],
  "p_roadmap_status": "in_progress",
  "p_publish": true
}
```

Skip kun veikart / changelog:

```json
{
  "p_pr_number": 99,
  "p_pr_title": "docs: typos",
  "p_merged_at": "2026-12-07T12:00:00Z",
  "p_changelog_title": null,
  "p_changelog_body": null,
  "p_roadmap_slugs": [],
  "p_publish": true
}
```

## `created_by` på system-rader

PR-ingest setter `created_by = NULL` på endringslogg. Idempotens ligger på `idempotency_key`
alene for disse radene (partial unik indeks). Admin-opprettede poster beholder
`(created_by, idempotency_key)` som før.