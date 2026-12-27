# Formbricks i fm-admin

Panel under **Hva lurer folk på?** (`adminHubRoutes.innsikt`) via `AdminPlacementOpsToolsSection` (placement `innsikt`).

## Miljøvariabler (fm-admin / Coolify)

| Variabel | Påkrevd | Beskrivelse |
|----------|---------|-------------|
| `FORMBRICKS_API_KEY` | Ja (for live data) | Management API-nøkkel, kun server |
| `FORMBRICKS_APP_URL` | Nei | Standard `https://svar.heyklever.app` |
| `FORMBRICKS_ENVIRONMENT_ID` | Nei | Filtrerer undersøkelsesliste |
| `FORMBRICKS_WORKSPACE_ID` | For opprettelse | Workspace ved `POST /surveys` (fallback: environment-id / `NEXT_PUBLIC_*`) |
| `ANSWER_LLM_URL` / `OLLAMA_BASE_URL` + `ANSWER_LLM_MODEL` | Nei | Lokal AI for fritekst-temaer (fallback: deterministisk) |
| `FM_FORMBRICKS_E2E` | Nei | Kun CI/lokalt — aktiverer `/e2e/formbricks` og `/api/e2e/formbricks/*` |

Offentlige nettsiden bruker fortsatt `NEXT_PUBLIC_FORMBRICKS_*` i `fm-web`.

## Management API (self-hosted Formbricks 6.2.0)

Støttet i integrasjonen (via `x-api-key`):

- `GET /api/v1/management/surveys` — liste
- `GET /api/v1/management/surveys/{id}` — spørsmål og metadata
- `GET /api/v1/management/responses?surveyId=&limit=&skip=` — paginerte svar (henter automatisk ved visning)
- `POST /api/v1/management/surveys` — opprett utkast (min. én `openText`, status `draft`)
- `PUT /api/v1/management/surveys/{id}` — status (`inProgress` / `paused` / `completed`)

Ved HTTP 404/405 vises forklaring i UI med lenke til Formbricks.

## Database

Migrasjon `20261227140000_formbricks_poll_suggestions.sql`: tabell `formbricks_poll_draft_suggestions` (ingen rå svar, kun foreslåtte avstemningsutkast til Mathias). **Manuell apply** av Coolify Expert etter backup.

## Utkast

- **Blogg / publiseringsstudio:** `createBlogDraft` (CMS-utkast, ikke publisert).
- **Avstemning:** rad i `formbricks_poll_draft_suggestions` vises i **Utkastkø** (`godkjenning` → Avstemninger). Godkjenning oppretter upublisert `polls`-utkast (`track=citizen`, `status=draft`); publisering skjer kun manuelt i admin.

## E2E

`e2e/admin-formbricks.spec.ts` med mock-data (`FM_FORMBRICKS_E2E=1`), inkl. lagring og godkjenning/avvisning i utkastkø via `/e2e/formbricks/godkjenning`. Testruter er deaktivert uten flagget.