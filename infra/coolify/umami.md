# Self-hosted Umami på Coolify

Anonym besøksanalyse for **fm-web** (`www.folkets-meninger.no`). Tracker lastes fra **`/stats/script.js`** på eget domene og proxier til Umami **kun over internt nett** — nettleseren snakker aldri direkte med Umami-hosten.

Drift på Coolify-server **`klever`**. Ikke Vercel.

## Prod-status (sjekkliste)

| Sjekk | Status |
|-------|--------|
| Umami-tjeneste i Coolify | Egen tjeneste; **ingen** offentlig domene eller tunnel |
| fm-web `NEXT_PUBLIC_ANALYTICS_ENABLED` | `true` når analyse skal på |
| fm-web `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | UUID fra Umami UI |
| fm-web `UMAMI_INTERNAL_URL` | Intern base-URL (kun server/runtime) |
| Bot-filter i Umami UI | Aktiver etter første deploy (se under) |

**Offentlige tall** (førsteparts + Umami) er JS-baserte og bot-filtrerte. **Traefik-tall** inkluderer crawlere — se [`access-log-metrics.md`](access-log-metrics.md).

## Tjeneste

| Felt | Verdi |
|------|--------|
| Coolify-app | Ny tjeneste fra Docker-image (ikke repo-build) |
| Image | `ghcr.io/umami-software/umami:postgresql-latest` |
| Tilgjengelighet | **Kun internt** i Coolify-nettverket (ikke offentlig DNS, ikke tunnel) |
| Intern port | Container **3000** |

## Postgres (egen database)

Umami skal ha **egen Postgres-database** på klever — **ikke** Supabase/`public`-databasen til appen og **ikke** Payload-schema `payload`.

- Opprett database + rolle med full tilgang kun til den databasen.
- Sett `DATABASE_URL` i Coolify (format `postgresql://…` — **verdi kun i Coolify**, aldri i repo eller PR).

## Miljøvariabler på Umami-tjenesten (kun navn)

| Variabel | Formål |
|----------|--------|
| `DATABASE_URL` | Postgres-URL til Umami-databasen |
| `APP_SECRET` | Session-/krypteringsnøkkel for Umami-admin (generer sterk tilfeldig streng) |
| `DISABLE_TELEMETRY` | Sett `1` — slå av Umami vendor telemetry |

Ingen andre hemmeligheter trengs for grunnoppsettet. Admin-passord settes i Umami UI ved første innlogging.

## Nett

- **Ikke** eksponer Umami mot internett. Admin når tjenesten via Coolify/internt nett eller VPN — ikke via `fm-web`.
- fm-web proxier `GET /stats/script.js` og `POST /stats/api/send` til `UMAMI_INTERNAL_URL` ved **runtime** (ikke baked i Docker-build).

## Umami: nettsted i UI

Etter deploy og første admin-bruker:

1. Logg inn på Umami (intern URL).
2. Opprett **ett** nettsted for hoveddomenet, f.eks. navn «Folkets Meninger», domene **`folkets-meninger.no`** (inkluder **`www`** slik Umami støtter — én nettside-ID for fm-web inkl. `/blogg`).
3. Kopier **Website ID** (UUID) til Coolify på `fm-web`.

**Ikke** opprett separat nettsted for `cms.folkets-meninger.no` i denne fasen.

### Cookieless

Aktiver **cookieless tracking** i Umami (Settings / nettsted). fm-web sender `data-do-not-track`, `data-exclude-search` og bruker **ingen** cookies eller `localStorage` for Umami.

### Bot-filtrering

1. I Umami: skru på **bot filtering** hvis tilgjengelig.
2. fm-web førsteparts: `lib/analytics/bot.ts` + `POST /api/analytics/collect`.
3. Hold beskrivelsen synkron: «Vi teller menneskelig trafikk; crawlere filtreres.»

## fm-web — slå på Umami

Sett i Coolify på **`fm-web`** (kun navn — verdier i Coolify, ikke i repo):

| Variabel | Merknad |
|----------|---------|
| `NEXT_PUBLIC_ANALYTICS_ENABLED` | `true` |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | UUID fra Umami |
| `UMAMI_INTERNAL_URL` | Intern base-URL til Umami (f.eks. `http://<coolify-service-name>:3000` — **uten** avsluttende slash) |

Valgfritt (server-only):

| Variabel | Merknad |
|----------|---------|
| `UMAMI_ADMIN_URL` | Lenke «Åpne Umami» på `/dashboard/admin/statistikk` (intern/admin-URL) |
| `ANALYTICS_COLLECT_SECRET` | Førsteparts `/api/analytics/collect` (uavhengig av Umami) |

Deploy `fm-web` på nytt. Lokalt forblir analyse av som standard (se `.env.example`).

**Verifisering:**

1. `NEXT_PUBLIC_ANALYTICS_ENABLED=true`, `UMAMI_INTERNAL_URL` og `NEXT_PUBLIC_UMAMI_WEBSITE_ID` satt → forsiden henter `script.js` fra **`https://www.folkets-meninger.no/stats/script.js`** (samme origin).
2. Nettverksfanen viser **ikke** kall til intern Umami-host.
3. Umami-dashboard viser sidevisninger på tillatte stier (ikke admin, ikke `/auth`, ikke Min side, ikke sider med id i URL — se `lib/analytics/umami-paths.ts`).

Mangler én av påkrevde variabler → ingen script-tag, ingen `/stats`-kall, ingen konsollfeil.

## Hvilke sider måles (fm-web)

**Måles (utdrag):** forsiden, `/blogg`, tillitssider, `/del/*`, `/embed/*`, og utvalgte **liste**-sider under `/dashboard` uten id i stien (f.eks. `/dashboard/utforsk`, `/dashboard/avstemninger`).

**Måles ikke:** `/dashboard/admin/*`, `/dashboard/min-side/*`, `/auth/*`, `/profil/*`, `/api/*`, chat/valgomat/innsikt m.m., og dashboard-sider med **id** i URL (sak, avstemning, politiker, meninger, …). Query-strenger sendes aldri til Umami.

## Førsteparts hendelser (app-databasen) — separat

Admin-statistikk for delingslenker, UTM og produktmetrikker ligger i **Supabase `public`**, ikke i Umami — se migrasjoner `20261101120000`–`20261101140000` (manuell apply av Coolify Expert).

## Backup

- Regelmessig **`pg_dump`** av **kun Umami-databasen** på klever.
- **Ikke** forveksle med Supabase-produksjon.

## Drift

| Emne | Anbefaling |
|------|------------|
| Healthcheck | Coolify mot Umami `/api/heartbeat` eller `/` |
| Oppgradering | Pin image-tag; test cookieless på ny versjon |
| Telemetri | Hold `DISABLE_TELEMETRY=1` |
| Personvern | `lib/legal/privacy-notice-content.ts` |

## Relatert

- App: `lib/analytics/flags.ts`, `lib/analytics/umami-script.tsx`, `lib/analytics/umami-paths.ts`, `app/stats/`
- CMS (uten Umami-script): `infra/coolify/cms.md`
- Historisk infra-plan: `infra/coolify/README.md`