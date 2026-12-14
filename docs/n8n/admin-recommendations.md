# n8n — Daglige admin-anbefalinger (Umami)

Kontrakt mellom n8n-workflow (lokal modell) og Supabase `public.admin_recommendation_runs`
(migrasjon `20261214100000_admin_recommendations.sql`). **Ikke auto-appliert på prod** — Coolify Expert
kjører SQL manuelt etter godkjenning.

Admin-visning: `/dashboard/admin/statistikk` (kortet «Anbefalinger»).

## Autentisering

| Felt | Verdi |
|------|--------|
| Credential (navn i n8n) | **Folkets Stemme Self-hosted** (service role) |
| Header | `apikey: <SUPABASE_SERVICE_ROLE_KEY>` |
| Header | `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>` |
| Content-Type | `application/json` |

Kun `service_role`: `REVOKE EXECUTE` fra `PUBLIC`, `anon`, `authenticated`.

## HTTP: `n8n_store_admin_recommendations`

```http
POST {SUPABASE_URL}/rest/v1/rpc/n8n_store_admin_recommendations
apikey: {service_role}
Authorization: Bearer {service_role}
Content-Type: application/json
```

Body (PostgREST):

```json
{
  "p_payload": {
    "schema_version": 1,
    "generated_at": "2026-12-14T06:15:00+01:00",
    "run_date": "2026-12-14",
    "period_days": 7,
    "model": "local-llama-3.1-8b",
    "source_summary": "Toppstier og kilder fra Umami siste 7 dager.",
    "items": [
      {
        "kind": "blog_topic",
        "title": "Energi og strømpris",
        "reason": "Bloggartikkelen «Strømstøtte forklart» hadde høy vekst i sidevisninger siste uke.",
        "priority": 1,
        "metrics": {
          "pageviews": 1234,
          "visitors": 890,
          "change_pct": 12,
          "previous_pageviews": 1100,
          "pageviews_30d": 5400,
          "visitors_30d": 3100
        },
        "links": [
          { "label": "Bloggartikkel", "path": "/blogg/stromstotte-forklart" },
          { "label": "Bloggoversikt", "path": "/blogg" }
        ],
        "ref": { "type": "blog_post", "id": "stromstotte-forklart" }
      },
      {
        "kind": "issue",
        "title": "Prop. 133 L",
        "reason": "Saken får trafikk fra søk og deling uten at den er løftet i redaksjonell kalender.",
        "priority": 2,
        "metrics": {
          "pageviews": 640,
          "visitors": null,
          "change_pct": null,
          "previous_pageviews": null,
          "pageviews_30d": 2100,
          "visitors_30d": null
        },
        "links": [{ "label": "Saken", "path": "/saker/103102" }],
        "ref": { "type": "issue", "id": "103102" }
      }
    ]
  }
}
```

### Validering (`SQLSTATE 22023` ved brudd)

| Felt | Regel |
|------|--------|
| `schema_version` | `1` |
| `generated_at` | Gyldig `timestamptz` |
| `run_date` | Gyldig `date` (unik per dag; ny kjøring samme dag **erstatter** raden) |
| `period_days` | Heltall `1`–`90` |
| `model` | Fri tekst, maks 100 tegn |
| `source_summary` | Valgfri, maks 2000 tegn |
| `items` | Array med `1`–`15` elementer |
| `items[].kind` | `blog_topic`, `issue`, `politician`, `trend` |
| `items[].title` | 1–120 tegn |
| `items[].reason` | 1–600 tegn |
| `items[].priority` | `1`, `2` eller `3` |
| `items[].metrics` | Valgfri; tillatte nøkler: `pageviews`, `visitors`, `change_pct`, `previous_pageviews`, `pageviews_30d`, `visitors_30d` — hver verdi er tall eller `null` |
| `items[].links` | Valgfri array, maks 5; `label` maks 60 tegn; `path` må starte med én `/`, ikke `//`, ingen protokoll (`://`), maks 300 tegn |
| `items[].ref` | Valgfri; `type` i `issue`, `politician`, `blog_post` eller `null`; `id` tekst eller `null` |

### Suksess-respons

```json
{
  "id": "00000000-0000-4000-8000-000000000001",
  "stored_at": "2026-12-14T05:20:01.234567+00:00"
}
```

## Lesing i admin (fm-web)

Server henter siste rad via `admin_get_latest_recommendations(p_admin_user_id)` med `service_role`
etter `requireAdmin()` — aldri fra nettleseren med service-nøkkel.

Se også `docs/security-allowlist.md` for EXECUTE-rettigheter.