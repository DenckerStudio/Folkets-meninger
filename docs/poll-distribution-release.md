# Visning av avstemningsresultater

## Kall og tilgang

- GET /api/polls, avstemningsliste og detalj, deling, embed, sak, forskningstema, politikerpanel og forsiden bruker forespørselens Supabase-klient for personlige resultater. Chat videresender allerede klienten. SQL leser auth.uid() fra JWT og krever kvittering for samme avstemning. Ingen klientvalgt bruker-ID i aggregatene.
- Metadata, delingsbilder, åpne kort med kun antall, Innsikt, politikerhistorikk uten seer og ukesbrevets offentlige kilde bruker anonym klient. Ukesbrevet hopper over skjult fordeling.
- POST /api/polls bruker verifisert getUser() før eksisterende servicekall for stemme, kvittering og egen stemme. cast_poll_vote returnerer nasjonale tall internt. API-et sladder fortsatt før svar. Intern admin/nyhetsbrev bruker eksplisitt serviceklient. Ingen nye servicekall. Innlogget admin får ingen særrett til fordeling via offentlig RPC. Eksisterende publiseringsfilter beholdes for antall. Fylkesgrensen gjelder også internt.
- Planlagte avstemninger utelates fra appens offentlige lesing frem til åpning. Innsikt kontrollerer oppsummeringens ID-er på nytt og henter fylker bare for avsluttede avstemninger. Manglende status gir ingen visning. Kontroller før og etter SQL at fremtidige avstemninger ikke vises som avsluttet, at åpen Innsikt kun viser antall, og at avsluttede fylker med 4 og 5 stemmer vises henholdsvis skjult og publisert. Status closed eller passert closes_at på open gir offentlig fordeling fra fem. Fylker beholder antall, nullstilte valg og sufficientData=false ved skjuling. API-et utelater fylker før egen stemme på åpen avstemning.

## Før separat manuell utrulling

1. Chief of Staff tar verifisert backup med gjenopprettingstest og lagrer funksjonsdefinisjoner, eiere og ACL for begge RPC-er og poll_allows_public_aggregate. Kontroller at funksjonseier kan kjøre den nye hjelpefunksjonen og lese kvitteringer. Bekreft at ingen navnekollisjon finnes.
2. Prøvekjør 20261230210000_poll_distribution_visibility.sql på isolert skjemakopi med syntetiske data. Kontroller roller, JWT, RLS, POST og GET før og etter femte stemme, fylke og avslutning. Kontroller at anonym og innlogget uten kvittering aldri får åpne fordelinger. Avbryt ved avvik.
3. Rull ut appen først med eksisterende sladding og forespørselsklienter. Etter godkjenning kjøres SQL separat i én transaksjon. Gamle klienter beholder svarformat og antall, men anonyme kall får skjult åpen fordeling. Verifiser på nytt med syntetiske testkontoer i testmiljø.
4. Ved feil før commit brukes ROLLBACK. Etter commit behold SQL-vernet ved app-rollback. Ved nødvendig SQL-tilbakerulling stenges EXECUTE for PUBLIC, anon og authenticated i samme transaksjon som restaurering av lagrede definisjoner og eiere. Fjern hjelpefunksjonen etter avhengighetene. Hold offentlige kall stengt til korrigert versjon er testet. Gamle rettigheter alene ville gjenåpne innsyn.

## Separat oppfølging av generation_metadata

20260821130000 oppretter kolonnen. 20261018150000 gir SELECT på hele tabellen fra polls_select_public i 20260819210000. 20261102103527 begrenser rader, ikke kolonner. Denne kjeden tillater dermed direkte lesing av metadata på synlige rader selv om appens POLL_LIST_SELECT utelater dem. Faktiske driftsgrants er ikke kontrollert. Sjekk uten å lese innhold i en godkjent katalogkontroll.

```sql
SELECT r, has_table_privilege(r, 'public.polls', 'SELECT'),
       has_column_privilege(r, 'public.polls', 'generation_metadata', 'SELECT')
FROM unnest(ARRAY['anon','authenticated']) AS roles(r);
```

Kartlegg også mobil, admin og andre direkte klienter før egen migrasjon. Fjern tabell-SELECT inkludert arvede tilganger og eventuelle direkte kolonnegrants, gi eksplisitt offentlig kolonneliste og behold intern lesing bak adminport. Test liste, detalj og avvist metadatafelt for begge roller.

## Lokal reproduksjon

Kjør fra reporoten med Node 24 og installerte appavhengigheter.

```sh
node --import tsx app/api/polls/route.test.ts
node --import tsx lib/innsikt/load-page-data.test.ts
node --import tsx lib/innsikt/privacy.test.ts
tmp=$(mktemp -d)
npm install --prefix "$tmp" --ignore-scripts @electric-sql/pglite@0.6.4
cp scripts/test-poll-distribution.mjs "$tmp/"
node "$tmp/test-poll-distribution.mjs"
```

PGlite bruker minimalt skjema og simulerer JWT-funksjonene. API-testen simulerer Supabase og eldre RPC-svar. Testene dekker ikke en full Supabase-installasjon eller reelle økter.
