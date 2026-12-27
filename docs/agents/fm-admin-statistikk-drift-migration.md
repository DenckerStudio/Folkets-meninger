# fm-admin: Statistikk → Drift og helse (oppfølging)

Del **3A** forenklet `/dashboard/admin/statistikk` til fire hovedfaner med native UI.
**Drift- og analyse-lenker** (åpnes i ny fane, ingen iframes) ligger i den **sekundære seksjonen**
nederst på statistikksiden (`#admin-statistikk-drift-verktoy`), ikke i hovedfanene.

## Verktøy som flyttes i en senere PR

Planlagt egen side **«Drift og helse»** skal eie:

| Verktøy | Ops-id / embed | Miljøvariabel |
|---------|----------------|---------------|
| Uptime Kuma | `oppetid` | `UPTIME_KUMA_ADMIN_URL` |
| Beszel | `serverovervaking` | `BESZEL_ADMIN_URL` |
| Dozzle | `docker-logger` | `DOZZLE_ADMIN_URL` |
| GlitchTip (full UI) | `feilsporing` | `GLITCHTIP_ADMIN_URL` |
| Unlighthouse (full rapport) | `seo-ytelse` | `UNLIGHTHOUSE_ADMIN_URL` |
| Rybbit (full analyse) | `rybbit` | `RYBBIT_ADMIN_URL` |
| n8n drift | — | `AdminN8nDriftStrip` / systemhelse |
| n8n status | — | eksisterende status-API |

Shlink, Listmonk, Postiz, Formbricks, Hindsight m.m. **forblir** på sine hub-sider
(Publiseringsstudio, innsikt, Research).

## Slik flytter du dem senere

1. Opprett `apps/admin/app/dashboard/admin/drift-og-helse/` med samme
   `loadAdminOpsToolsForPlacement(...)` / `loadAdminAnalyticsEmbedTools()`-mønster,
   men med placement `drift` (ny) i `lib/admin/ops-tools/placements.ts`.
2. Flytt drift-lenkelisten, `AdminN8nDriftStrip` og tilhørende query
   (`?verktoy=`, `?fane=verktoy`) fra statistikk til den nye ruten.
3. Oppdater `mapVerktoyQueryToDestination('')` og legacy `?fane=verktoy`-videresending
   i `lib/admin/ops-tools/placements.ts` / `lib/admin/hub-routes.ts`.
4. Fjern sekundærseksjonen fra `admin-statistikk-client.tsx` når siden er live og lenket i
   `lib/admin/nav.ts`.

## Gamle statistikk-URL-er

`?fane=oversikt|trafikk|umami|deling|feil|verktoy` mappes i
`lib/admin/analytics/statistikk-tabs.ts` (`resolveAdminStatistikkTabId`).
`fane=verktoy` åpner drift-seksjonen og bevarer `?verktoy=` for valgt verktøy.