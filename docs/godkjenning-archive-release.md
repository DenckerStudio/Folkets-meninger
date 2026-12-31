# Arkiv i fm-admin etter #622

Manuell endring ved Chief of Staff. Hold adminutrulling separat.

1. Bekreft en fersk, gjenopprettbar sikkerhetskopi av skjema, data og rettigheter.
   Prøv gjenoppretting isolert. Kontroller migrasjonshistorikk, arkivtabell, aktiv unik
   indeks og begge parene med queue_archived_at og queue_archived_reason. Stopp ved
   delvis installasjon eller avvik mellom aktiv arkivrad og kildestatus.
2. Prøvekjør i en isolert kopi med syntetiske data som postgres. Kjør først
   `supabase/migrations/20261230203000_godkjenning_queue_archive.sql` (#622)
   hvis den mangler, deretter
   `supabase/migrations/20261231200000_godkjenning_archive_atomic.sql`.
   Filene har egne transaksjoner. Bekreft rettigheter, status og konflikter før
   eventuell separat godkjent manuell kjøring i samme rekkefølge.
3. Bekreft at PostgREST ser RPC-en og at bare service_role kan kalle den blant
   API-rollene. Test admin i isolert miljø med begge kildetyper og en oversettelse.
   SoMe og nyhetsbrev går tilbake til til_godkjenning ved gjenoppretting.
   Andre typer får kun arkivrad. Eksterne kilder endres ikke og kan ikke låses her.
   Eldre klienter uten expectedAt får statuskontroll uten versjonssammenligning.
4. Før separat adminutrulling, kontroller at planlagt jobb finnes og bruker autentisert
   POST til `/api/cron/godkjenning-queue-auto-archive`. GET gir 405.
   Ved 500, les failures og archivedKeys før ny kjøring. Hvert utkast er én transaksjon.
   Kontroll av kandidater gjelder returnerte køelementer. Eksisterende køadaptere
   kan utelate utilgjengelige kilder. Ingen endring i n8n inngår.

Ved feil, stopp videre utrulling og arkivskriving. Rull admin tilbake til siste
versjon før #622. Behold arkivhistorikken og kolonnene. Når ingen klient bruker
RPC-en, kan eier fjerne bare den nye funksjonen i en separat godkjent transaksjon
med `DROP FUNCTION public.change_godkjenning_archive(text,text,boolean,timestamptz,text,text,boolean,timestamptz)`.
Ved dataskade, gjenopprett backup isolert og avstem senere skriverunder før reparasjon.

## Lokal test

Bruk en tom engangsklynge med pgcrypto tilgjengelig, kun på 127.0.0.1 port 54627,
postgres-bruker og lokal testautentisering. Kjør `node scripts/test-godkjenning-archive.mjs`
fra roten. Testen oppretter roller og syntetiske tabeller i postgres-databasen.
Stopp klyngen etterpå. Kjør `node --import tsx lib/admin/godkjenning/archive-routes.test.ts`
for å teste rutene med simulerte adaptere.
