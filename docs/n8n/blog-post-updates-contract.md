# n8n → fm-web: bloggoppdateringer på publiserte innlegg

Beskyttet med `x-cron-secret: $CRON_SECRET` (samme som øvrige `/api/ops/*`).

Oppdateringer lagres i Payload-samlingen `post-updates` (fm-cms). Auto-publisering er
tillatt kun når **hendelses­kobling** og **fakta­sjekk** passerer på serveren. Ellers
lagres utkast (`_status: draft`) til manuell vurdering i CMS. Skjulte oppdateringer gjenopprettes
aldri av n8n.

## 1. List publiserte innlegg

`POST https://www.folkets-meninger.no/api/ops/blog/published-posts`

Body (valgfritt):

```json
{ "page": 1, "limit": 50 }
```

`limit` maks 100.

Respons:

```json
{
  "posts": [
    {
      "slug": "eksempel",
      "title": "…",
      "bodyMarkdown": "…",
      "publishedAt": "2026-10-01T08:00:00.000Z",
      "sourceEvent": "research_topic:abc",
      "relatedSakIds": ["103102"],
      "relatedHoringIds": ["10005964"],
      "sources": [{ "label": "Regjeringen", "url": "https://www.regjeringen.no/…" }],
      "updates": [
        {
          "eventKey": "42::stortinget:vote:103102:2026-12-20",
          "eventId": "stortinget:vote:103102:2026-12-20",
          "updateDate": "2026-12-20",
          "status": "published",
          "visibility": "visible",
          "bodyMarkdown": "…"
        }
      ]
    }
  ],
  "page": 1,
  "totalPages": 3,
  "totalDocs": 120
}
```

## 2. Legg til oppdatering

`POST https://www.folkets-meninger.no/api/ops/blog/post-updates`

Body:

```json
{
  "slug": "eksempel",
  "event_id": "stortinget:vote:103102:2026-12-20",
  "update_date": "2026-12-20",
  "body_markdown": "Kort avsnitt uten overskrift. Eksakte datoer og tall fra kilden.",
  "sources": [{ "label": "Stortinget", "url": "https://www.stortinget.no/…" }],
  "source_corpus": "Full kildetekst som tall, datoer og navn er sjekket mot …",
  "missing_counterpart": null,
  "event_binding": {
    "kind": "stortinget_sak",
    "sak_id": "103102"
  }
}
```

### event_binding

| kind | Krav |
|------|------|
| `stortinget_sak` | `sak_id` må finnes på innleggets `relatedSakIds`. |
| `stortinget_horing` | `horing_id` må finnes på innleggets `relatedHoringIds`. |
| `source_event` | `source_event` identisk med innleggets `sourceEvent`. |
| `external` | `external.strong_link` + `external.primary_source_url`. For regjeringen.no/nyhet: sterk kobling til samme sak (delt sak-ID, `sourceEvent`, eller primærkilde som finnes på innlegget) — ikke tema eller embedding alene. |

Eksterne `strong_link`-verdier: `shared_sak_id`, `shared_horing_id`,
`shared_source_event`, `shared_post_primary_source_url`,
`regjeringen_document_in_post_sources` (+ `document_ids_in_corpus`).

Respons:

```json
{
  "ok": true,
  "slug": "eksempel",
  "eventKey": "42::stortinget:vote:103102:2026-12-20",
  "published": true,
  "created": true,
  "skippedHidden": false,
  "adminUrl": "https://cms…/admin/collections/posts/…"
}
```

- `published: false` → utkast i CMS (kobling eller fakta­sjekk feilet).
- `skippedHidden: true` → eksisterende skjult oppdatering — ingen endring.
- `created: false` → idempotent treff på samme `event_id` for samme innlegg.

## Deploy

1. Kjør Payload-migrasjon `20261228_120000_post_updates` på fm-cms (Coolify Expert).
2. Deploy fm-cms deretter fm-web (ingen nye secrets).