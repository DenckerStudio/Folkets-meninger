# fm-admin: Statistikk → Drift og helse

Del **3A** forenklet `/dashboard/admin/statistikk` til fire hovedfaner med native UI.
Del **3B** (2026-12) flyttet drift til **`/dashboard/admin/drift`** («Drift og helse») med native
paneler og egne API-er under `/api/admin/drift/*`.

## Statistikk (etter 3B)

- Rybbit, Umami, Unlighthouse og plattformtall forblir på statistikk.
- Gamle lenker `?fane=verktoy` og `?verktoy=` på statistikk **videresender** til drift-siden.

## Drift og helse eier nå

| Verktøy | Native i admin | Miljøvariabel |
|---------|----------------|---------------|
| Uptime Kuma | Oppetidsstripe + monitorer | `UPTIME_KUMA_*` |
| GlitchTip | Feilliste, løs/ignorer | `GLITCHTIP_API_*`, `GLITCHTIP_ORGANIZATION_SLUG` |
| n8n | Automatiseringer (eksplisitt FM allowliste; skjuler arkivert) | `N8N_API_KEY`, `N8N_API_URL` |
| Beszel + gpu-exporter | Server + GPU-kort | `BESZEL_*`, `GPU_EXPORTER_INTERNAL_URL` |
| Dozzle | «Åpne container-logger» på tjenestekort | `DOZZLE_ADMIN_URL` |
| Lokal AI | Modellstatus, køer, rescoring innboks | `ANSWER_LLM_*`, `OLLAMA_*`, `EMBED_*` |

Shlink, Listmonk, Postiz, Formbricks, Hindsight m.m. **forblir** på hub-sider.

## Nye server-only nøkler (3B)

- `BESZEL_API_URL`, `BESZEL_API_EMAIL`, `BESZEL_API_PASSWORD`
- `GPU_EXPORTER_INTERNAL_URL`
- `LLAMA_SERVER_INTERNAL_URL`
- `N8N_DRIFT_VISIBLE_WORKFLOW_IDS` (valgfri komma-liste som **utvider** allowlisten i kode)
- `N8N_DRIFT_RERUN_WORKFLOW_IDS` (valgfri overstyring — manuell kjøring er deaktivert inntil n8n API støtter det)