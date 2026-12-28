# n8n → fm-web: bloggoppdateringer på publiserte innlegg

Beskyttet med `x-cron-secret: $CRON_SECRET` (samme som øvrige `/api/ops/*`).

Oppdateringer lagres i Payload-samlingen `post-updates` (fm-cms). Auto-publisering er
tillatt kun når **uavhengig hendelsesverifisering** og **fakta­sjekk** passerer på serveren.
Tydelig feil kobling (`422`) lagres ikke på innlegget. Usikker kobling eller redaksjonelle
feil → utkast (`_status: draft`) til manuell vurdering i CMS. Skjulte oppdateringer gjenopprettes
aldri av n8n.

## 1. List publiserte innlegg

`POST https://www.folkets-meninger.no/api/ops/blog/published-posts`

Body (valgfritt):

```json
{ "page": 1, "limit": 50 }
```

`limit` maks 100.

`updates` inkluderer **alle** statuser og synligheter (draft/published, visible/hidden) slik at
n8n ikke sender samme hendelse på nytt.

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
  "event_id": "stortinget:vote:103102:88441:2026-12-20",
  "update_date": "2026-12-20",
  "body_markdown": "Kort avsnitt uten overskrift. Eksakte datoer og tall fra kilden.",
  "sources": [{ "label": "Stortinget", "url": "https://www.stortinget.no/…" }],
  "source_corpus": "Full kildetekst som tall, datoer og navn er sjekket mot. 2026-12-20 … 103102 …",
  "missing_counterpart": null,
  "vote_verification": {
    "position": "for",
    "alternative_proposal_checked": true
  },
  "event_reference": {
    "provider": "stortinget",
    "kind": "votering",
    "sak_id": "103102",
    "votering_id": "88441"
  }
}
```

### event_reference (påkrevd)

Serveren verifiserer hendelsen **uavhengig** av det n8n sender som kobling — ikke stol på
`sak_id` alene fra listen over innlegg.

| provider | kind | Felter | Verifisering |
|----------|------|--------|--------------|
| `stortinget` | `votering` | `sak_id`, `votering_id` | Henter voteringer fra `data.stortinget.no`; `sak_id` må finnes på innlegget. |
| `stortinget` | `horing` | `horing_id` | Henter høring fra Stortinget; høring/sak må matche innleggets `relatedHoringIds` / `relatedSakIds`. |
| `stortinget` | `sak` | `sak_id` | `sak_id` på innlegget **og** eksakt forekomst i `source_corpus`. |
| `external` | — | `primary_source_url`, `subject_identifiers[]` | `primary_source_url` må være i `sources` og `source_corpus`. Hver identifikator (sak-ID, Prop.-nr., osv.) må forekomme **eksakt** i korpus og knytte til innleggets sak/høring/kilde — ikke delstrenger. |

Eksterne nyheter/regjeringen: bruk konkrete identifikatorer i `subject_identifiers` som dokumentet
faktisk nevner (samme sak som innlegget).

### vote_verification

Påkrevd når `event_reference.kind` er `votering`. `alternative_proposal_checked: true` når teksten
beskriver stemme mot eller partiet hadde alternativt forslag.

### Datoer og fakta

- `update_date`: gyldig kalenderdato `YYYY-MM-DD`, ikke i fremtiden (Europe/Oslo), ikke før
  innleggets `publishedAt`, må finnes i `source_corpus`, og ikke før hendelsen (Stortinget) når kjent.
- Tall, ISO-datoer og norske datoer (f.eks. `20. desember 2026`, `20.12.2026`) i teksten må finnes i
  `source_corpus`.
- Ved motstand/mot-parti: fyll `missing_counterpart` (min. 12 tegn) eller inkluder motpartens syn.
- Alle http(s)-lenker i `body_markdown` må være blant `sources`.

Respons:

```json
{
  "ok": true,
  "slug": "eksempel",
  "eventKey": "42::stortinget:vote:103102:88441:2026-12-20",
  "published": true,
  "created": true,
  "skippedHidden": false,
  "adminUrl": "https://cms…/admin/collections/post-updates/…"
}
```

- HTTP `422` + `error` → feil kobling; **ingen rad** opprettes i CMS.
- `published: false` → utkast (usikker kobling eller fakta­sjekk).
- `skippedHidden: true` → eksisterende skjult oppdatering — ingen endring.
- `created: false` → idempotent treff på samme `event_id` for samme innlegg.

## Deploy

1. Kjør Payload-migrasjon `20261228_120000_post_updates` på fm-cms (Coolify Expert).
2. Deploy fm-cms deretter fm-web (signering via `REVALIDATE_SECRET` på begge apper).