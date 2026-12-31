# Offentlig lesing av avstemninger

## Klientkontrakt

Den offentlige kolonnelisten følger `POLL_LIST_SELECT` i `lib/polls/service.ts`.

```text
id, track, status, title, neutral_summary, source_urls, stortinget_issue_id,
opens_at, closes_at, created_at, updated_at, expired_at, restored_at
```

| Kallsted | Tilgang og behov |
| --- | --- |
| `lib/polls/service.ts` | Detalj, sakskobling og søk bruker listen med anonym klient eller økt. Listekallet på serveren bruker samme felt. Chat, deling, innebygging og offentlige sider gjenbruker disse leserne. |
| `lib/politiker-profile-stemmer.ts` | Leser stortinget_issue_id og title, filtrerer på track/status og sorterer på updated_at. |
| `lib/content-feedback/snapshot.ts` | Leser id, title, neutral_summary og stortinget_issue_id via klienten som sendes inn. |
| Mobilnett og PWA | Bruker websidene. Stemmefeltene i hero, poll-ballot og share-poll-widget sender til `/api/polls`. Ingen separat direkte mobilprojeksjon funnet i dette repoet. |
| `scripts/capture-empty-poll-samples.mjs` | REST-kallet velger id og bruker track, status og created_at. RLS gjelder uendret. |
| `apps/admin/app/api/admin/polls/route.ts`, adminindeks og redaksjonspult | Adminruten krever requireAdmin. Interne oppslag med generation_metadata og citizen_initiative_id går via serviceklienten på serveren. Appens adminstatus gir ingen ekstra kolonner i en authenticated-økt. |
| Øvrige serverkall | Adminmodulene for dekning, nyhetsbrev, oppfanget, terskler og research, bloggkontekst, profil, samt utkast, status, frister, pensjonerte avstemninger og terskeljobber i lib/polls bruker serverklienter. Ingen nye tjenestenøkler eller RPC-er trengs. |

Listen omfatter heller ikke created_by eller citizen_initiative_id. Nye kolonner krever egen vurdering. SELECT *, utelatt REST-projeksjon og helradskall kan mislykkes. Ingen slik direkte offentlig tabellklient ble funnet her. SQL inne i eksisterende SECURITY DEFINER-funksjoner bruker funksjonseierens rettigheter. Migrasjonen endrer ingen funksjoner eller radregler.

## Separat manuell utrulling

1. Rull ut klientene med eksplisitt kolonneliste først. Kontroller med mobilansvarlig at også støttede versjoner utenfor dette repoet og eldre PWA-bunter er kompatible. Stopp før databaseendringen ved uavklart bruk av helrad eller ekstra felt.
2. Ta verifisert backup og gjennomfør gjenopprettingstest. Lagre tabell- og kolonnegrants, eiere, rollemedlemskap og policyer for kontrollert tilbakeføring. Bruk en isolert skjemakopi med syntetiske data og samme rollehierarki til prøvekjøring som postgres.
3. Kjør `20261231120000_polls_public_columns.sql` i prøvekopien, deretter `supabase/tests/polls_public_columns.sql` med feilstopper. Test også klientene gjennom PostgREST, inkludert liste, detalj, søk, admin og stemmegivning. Verifiser at tjenestekall og begge aggregatene fungerer. CI kjører migrasjonen etter den eldre, generelle tildelingen av rettigheter og etter at expired_at og restored_at finnes.
4. PUBLIC og direkte rettigheter håndteres i transaksjonen. Ved gjenstående tilgang via andre roller avbrytes migrasjonen, også ved medlemskap uten automatisk arv. PostgreSQL har ingen negativ kolonnerettighet. Avklar hvem som bruker foreldrerollen og skill ut en begrenset leserrolle før nytt forsøk. Ikke fjern rettigheter fra delte roller automatisk.
5. Først etter godkjent prøvekjøring utfører databaseansvarlig egen manuell utrulling. Bekreft med has_column_privilege for begge offentlige roller og service_role, og kontroller at senere generell GRANT SELECT ikke overskriver kolonnelisten. Ikke kjør testfilen i produksjon.
6. Ved feil før commit brukes ROLLBACK. Etter commit behold begrensningen og rett klienten eller gi bare den manglende, godkjente offentlige kolonnen. Dersom tilbakeføring er nødvendig, steng offentlig tabelltilgang først, gjenopprett verifiserte rettigheter i en isolert kopi og kontroller kolonnegrensen før gjenåpning.

## Isolert regresjonstest for kolonnerettigheter

Testen sammenligner effektive rettigheter med alle 13 feltene i appens liste. Den kontrollerer direkte tildelinger, PUBLIC, en ekstra syntetisk kolonne og tilbakeføring ved både arvet og valgfri rolletilgang. Den bruker kun en midlertidig database i minnet. Kjør fra reporoten.

```sh
tmp=$(mktemp -d)
npm install --prefix "$tmp" --ignore-scripts @electric-sql/pglite@0.6.4
cp scripts/test-polls-column-grants.mjs "$tmp/"
node "$tmp/test-polls-column-grants.mjs"
```
