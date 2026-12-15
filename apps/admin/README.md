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

## Nødvendige miljøvariabler

Se `.env.example`. Minimum for innlogging og rollesjekk:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (eller `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
- `SUPABASE_SERVICE_ROLE_KEY` (server-only, for admin-tjenester som i dag)

## Docker / Coolify

| | |
|---|---|
| **Build context** | Repoenrot (`.` ) |
| **Dockerfile** | `apps/admin/Dockerfile` |
| **Port** | `3002` |
| **Healthcheck** | `GET /api/health` → HTTP 200, body `{"ok":true}` |

```bash
docker build -f apps/admin/Dockerfile -t fm-admin .
docker run --rm -p 3002:3002 --env-file apps/admin/.env.local fm-admin
```

## Deling med fm-web

`@/*` peker på repo-roten (`lib/`, `components/`, …). `@/lib/admin/gate` overstyres til `apps/admin/lib/gate.ts` for admin-spesifikke omdirigeringer. Den offentlige appen (`/dashboard/admin`) er urørt i denne fasen.