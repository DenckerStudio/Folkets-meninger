# n8n → fm-web: bloggoppdateringer på publiserte innlegg

Beskyttet med `x-cron-secret: $CRON_SECRET` (samme som øvrige `/api/ops/*`).

Oppdateringer lagres i Payload-samlingen `post-updates` (fm-cms). Auto-publisering er
tillatt kun når **uavhengig hendelsesverifisering** og **redaksjonell fakta­sjekk** passerer på
serveren. Serveren henter Stortinget-data på nytt (ingen cache) og sammenligner `body_markdown`
og `source_corpus` mot det den selv hentet. Tydelig feil kobling (`422`) lagres ikke på innlegget.
Usikker kobling (f.eks. manglende hendelsesdato, oppstrømsfeil) eller redaksjonelle feil → utkast
(`_status: draft`) til manuell vurdering i CMS. Skjulte oppdateringer gjenopprettes aldri av n8n.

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
  "source_corpus": "Full kildetekst som tall, datoer og navn er sjekket mot. 2026-12-20 … 103102 … 88441 … 45 … 32 …",
  "missing_counterpart": null,
  "both_sides_covered": true,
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

Serveren verifiserer hendelsen **uavhengig** av det n8n sender som kobling. Den henter primærkilde
selv (Stortinget eller HTTPS til `primary_source_url` med SSRF-beskyttelse) og bruker innholdet som
autoritativ sannhet når teksten valideres.

| provider | kind | Felter | Verifisering |
|----------|------|--------|--------------|
| `stortinget` | `votering` | `sak_id`, `votering_id` | Henter voteringer fra `data.stortinget.no` uten cache; `sak_id`/`votering_id` må finnes i både `source_corpus` og `body_markdown`, med stemmetal som matcher Stortinget. |
| `stortinget` | `horing` | `horing_id` | Henter høring fra Stortinget; høring/sak må matche innleggets `relatedHoringIds` / `relatedSakIds`; tekst må inneholde `horing_id`. |
| `stortinget` | `sak` | `sak_id` | Henter sak fra Stortinget; `sak_id` i tekst og korpus; hendelsesdato fra `sist_oppdatert_dato` når den finnes. |
| `external` | — | `primary_source_url`, `subject_identifiers[]` (valgfritt, kun hint) | `primary_source_url` må være i `sources`. Server henter HTML, ekstraherer synlig tekst og sammenligner **kun** mot dokumentreferanser fra innleggets Stortinget-saker/høringer (ikke mot `source_corpus` eller `subject_identifiers` fra n8n). Krever eksakt Prop./Innst./Meld. St./Dokument 8 **i den hentede artikkelen** eller lenke til innleggets sak/høring. Annen Prop. i artikkelen → `422`. Mangler treff → **utkast**. Hendelsesdato fra `article:published_time` / JSON-LD, ikke vilkårlig dato i HTML. |

Eksterne nyheter/regjeringen: fyll `subject_identifiers` når du vet dokumentreferansen (f.eks.
`Prop. 133 L (2024–2025)`). Teksten og korpus må bruke samme eksakte referanse som primærkilden.

### Motpart / balanse

- Sett `both_sides_covered: true` når oppdateringen beskriver **både** syn for og syn mot (eller
  nøytral oppsummering med begge sider).
- Eller sett `missing_counterpart` til en forklaring (min. 12 tegn) på hvorfor motpartens syn ikke
  er med.
- Ord som tilskriver motiver (f.eks. «av politiske grunner») blokkerer auto-publisering → utkast.

Serveren bruker ikke lenger et enkelt ordmatch på «mot» alene (unngår stemmetal «45 mot 32»).

### vote_verification

Påkrevd når `event_reference.kind` er `votering`. `alternative_proposal_checked: true` når teksten
beskriver stemme mot eller partiet hadde alternativt forslag.

### Datoer og fakta

- `update_date`: gyldig kalenderdato `YYYY-MM-DD` i **Europe/Oslo**, ikke i fremtiden, må være **samme
  kalenderdag** som verifisert hendelsesdato fra Stortinget/primærkilde, og må være **etter**
  innleggets `publishedAt`.
- Tall i `body_markdown` må finnes i verifisert kildemateriale (Stortinget-respons eller hentet
  primærkilde) eller i `source_corpus` som stemmer med Stortinget.
- Ved motstand/mot-parti: `missing_counterpart` eller `both_sides_covered: true` (se over).
- Alle http(s)-lenker i `body_markdown` må være blant `sources`.

Oppstrømsfeil mot Stortinget eller primærkilde → utkast eller retrybar feil; ikke `500` med falsk
mismatch.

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

- HTTP `422` + `error` → tydelig feil kobling/konflikt; **ingen rad** opprettes i CMS.
- `published: false` → utkast (usikker kobling, manglende identifikator i ekstern artikkel, eller
  fakta­sjekk).
- `skippedHidden: true` → eksisterende skjult oppdatering — ingen endring.
- `created: false` → idempotent treff på samme `event_id` for samme innlegg.

## Deploy

1. Kjør Payload-migrasjon `20261228_120000_post_updates` på fm-cms (Coolify Expert).
2. Deploy fm-cms deretter fm-web (signering via `REVALIDATE_SECRET` på begge apper).