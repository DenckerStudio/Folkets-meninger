# fm-admin — Admin-hub (Folkets Meninger)

Egen Next.js-app for admin-funksjonalitet. Kjøres bak Cloudflare Access; alle sider og `/api/admin/*` krever innlogget Supabase-bruker med `admin`-rolle.

## Kommandoer (fra repo-roten)

```bash
npm ci --ignore-scripts
cd apps/admin && npm run dev      # http://localhost:3002
cd apps/admin && npm run build
cd apps/admin && npm run start    # port 3002
cd apps/admin && npm run lint
cd apps/admin && npm run typecheck
cd apps/admin && npm run test:unit
```

Kopier `.env.example` til `.env.local` og fyll inn variabelnavn (ingen hemmeligheter i repo).

## Miljøvariabler

Se `.env.example` — **samme variabelnavn som fm-web** der det er delt logikk (n8n, Umami, Stortinget, Stripe).

**Påkrevd for innlogging og rollesjekk:**

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (valgfri reserve: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
- `SUPABASE_SERVICE_ROLE_KEY` (server-only)

**Valgfritt** (appen bygger og starter uten dem; paneler viser rolig bokmål-melding): bl.a.
`STORTINGET_PERIODE_ID`, `STRIPE_SECRET_KEY`, Umami-variabler (`UMAMI_INTERNAL_URL`, …), og n8n-webhooks
(`N8N_AI_SUMMARY_WEBHOOK_*`, `N8N_RESEARCH_WEBHOOK_*`).

## Docker / Coolify

| | |
|---|---|
| **Build context** | Repoenrot (`.` ) |
| **Dockerfile** | `apps/admin/Dockerfile` |
| **Port** | `3002` |
| **Healthcheck** | `GET /api/health` på port 3002 → HTTP 200, body `{"ok":true}`. Coolify kjører egen sjekk med `curl` i containeren (curl er installert i runner-imaget). Dockerfile `HEALTHCHECK` bruker Node `fetch`. |
| **Tailwind** | `app/globals.css` har `@source` mot delte `components/` — nødvendig for sidebar-CSS i prod-bygget. |

```bash
docker build -f apps/admin/Dockerfile -t fm-admin .
docker run --rm -p 3002:3002 --env-file apps/admin/.env.local fm-admin
```

## UI-skall (shadcn)

Blokkene **sidebar-07** og **dashboard-01** er lagt inn via `npx shadcn add` (se `components.json`). Skallet er `components/admin-app-shell.tsx` (dashboard-01-layout) med `components/app-sidebar.tsx` (sidebar-07, `collapsible="icon"`) og tilpasset `components/admin-hub-nav.tsx` (admin-menypunkter). Ingen Refine/react-admin.

## Deling med fm-web

`@/*` peker på repo-roten (`lib/`, `components/`, …). `@/lib/admin/gate` overstyres til `apps/admin/lib/gate.ts`. Admin-sider og `/api/admin/*` ligger **kun** i denne appen (flyttet ut av fm-web).