# Lokal staging og gjenoppretting

Plan for eier. Ingen jobb eller ekstern kopi er satt opp her. Hold produksjonsdata, logger og
hemmeligheter på eiers systemer. Bruk bare syntetiske data i utvikling og CI.

## Avgrens ett gjenopprettingspunkt

Opprett en privat inventarliste for alle ressurser i Coolify (31 ved kartlegging).
Registrer også sandkasser og avledede tjenester. Før ressurs-ID, ansvarlig, versjon/image-digest,
volumer, avhengigheter, kilde-UUID per artefakt, mål, RPO/RTO og begrunnelse for utelatelser.
Kontroller faktisk konfigurasjon lokalt. Stans skriving og tøm køer i avtalt vindu for å
samordne databaser og filer. Hver dump har eget snapshot. Frys også rolle- og skjemaendringer.

- Supabase trenger alle relevante databaser, inkludert Auth, Storage-metadata og eventuelt
  `_supabase`. Ta globals én gang per klynge ved behov. Kartlegg eiere, medlemskap, ACL,
  tablespaces, locale, serverversjon og eksakte utvidelsesversjoner. [Logflare](logflare-wal-heartbeat.md)
  viser samme custom-format for et delskjema. [Umami](../../infra/coolify/umami.md) har egen DB.
- [fm-cms](../../infra/coolify/cms.md) er egen app på delt Postgres.
  [Payload](../../cms/src/payload.config.ts) bruker `DATABASE_URI` og `PAYLOAD_SCHEMA`
  (standard `payload`). Bekreft faktisk DB og ta separat dump hvis den avviker.
  Ta separat versjonert kopi av faktiske Storage-objekter og CMS-media (S3 eller volum).
  Lag liste med objekt-ID, versjon, størrelse og SHA-256. Avstem mot metadata.
- n8n CE trenger SQLite, resten av persistent datakatalog, community nodes, konfigurasjon,
  binary data og eventuelle eksterne lagre. Bruk konsistent volumsnapshot for filer.
  Ikke kopier åpen SQLite-fil alene. Håndter hver sandkasse separat.
- Ta med Coolify-kontrolldatabase, konfigurasjon, private nøkler og volumkart.
  Eier sikrer separat tilgang i sikkert hemmelighetslager til Coolify APP_KEY, n8n
  N8N_ENCRYPTION_KEY (også når autogenerert), Vault/pgsodium-rotmateriale, JWT-signering,
  DB-passord, CMS PAYLOAD_SECRET, objektlager og backupnøkler. Registrer kun versjonsreferanser.
  Aldri skriv ut, last ned eller legg hemmeligheter i Git. Også SQL og filkopier kan inneholde dem.

## Lokal kjøring hos eier

Linux, Python 3.11+, betrodd absolutt PATH med matchende Postgres-verktøy. Kjør som
dedikert bruker med nødvendig lesetilgang og lokal socket-autentisering. Ingen URI eller
passord på kommandolinjen. Bruk et separat kryptert filsystem utenfor checkout.
Kontroller monteringskilde og UUID uavhengig. Klargjør én tom katalog (0700, eid av brukeren)
på montert volum med filen `.backup-volume` som inneholder mål-ID (UUID og ett linjeskift).
Behold forventet ID i separat driftskonfigurasjon. Opprett aldri markøren fra backupjobben.
Avvis umontert volum før start. Hold katalog og overordnede stier utenfor andres skrivekontroll.

Sett variablene fra godkjent inventar. MAX og RESERVE er positive byteverdier.
Kjør én jobb om gangen, bare for relevante kilder. Kontroller at SQLite-filen faktisk
tilhører riktig instans. Verktøyet kan ikke bekrefte identitet ut fra innholdet.

```bash
set -eu
stage() { python3 scripts/stage-backup.py "$TARGET" "$VOLUME_ID" "$1" "$MAX" "$RESERVE" "${@:2}"; }
stage "$DB_ID" postgres "$SOCKET_DIR" "$PORT" "$DB_USER" "$DB_NAME"
stage "$CLUSTER_ID" globals "$SOCKET_DIR" "$PORT" "$DB_USER" "$DB_NAME"
stage "$N8N_ID" sqlite "$SQLITE_FILE"
```

Hver vellykket kjøring skriver ut en katalog-ID. Match manifest.json mot inventaret
(kilde, type, start/slutt i Unix-sekunder, fil, byte og SHA-256). Beregn på nytt med
`sha256sum` før overføring og etter uthenting. Kontroller mot separat autentisert manifest.
SQL-globals utelater rollepassord. SQLite bruker online backup og integrity_check.
pg_restore --list sjekker bare innholdsfortegnelsen. Ved feil, stopp og undersøk lokalt.
Etter rename kan katalogen finnes selv ved synkroniseringsfeil. Godta bare ID fra
kjøring med exitkode 0 etter fsync av filer og kataloger. Ignorer alle .partial og uventede kataloger. Ingen automatisk sletting.
Filgrensen gjelder per fil. Reserver i tillegg plass for journaler, metadata og tidligere
kjøringer. Bruk dedikert kvote som samlet grense. Ledig plass kan endres underveis.

## Backupserver og kontroll

Bruk 3-2-1 med original, separat lokal kopi og ekstern kopi i annet feildomene,
på minst to medietyper. Bruk privat tunnel, låst brannmur og kryptert restic-repo
med append-only-endepunkt for kilden. Skill ut retention/prune og tilhørende tilgang
på backupserveren. Avtal oppbevaring med eier. Hold også en frakoblet eller uforanderlig kopi.

- Lokal plass ≥ beholdte sett + største nye sett + midlertidige filer + reserve.
  Ekstern plass ≥ første sett + sum endrede byte over oppbevaring + vekst + vedlikeholdsrom.
  Mål faktisk deduplisering. Sett av separat restore-plass for utpakket DB, indekser, WAL og filer.
- Avtal maksimal alder og nedetid per kilde. Overvåk fra backupserveren. Varsle eier ved
  feil, manglende kilde, lite plass, manglende livstegn eller alder over RPO.
  Verifiser snapshot-ID og komplett inventar etter hver jobb. Kjør regelmessig
  `restic check --read-data` og full prøve minst kvartalsvis og etter versjonsbytter.

## Isolert prøve

Kjør `python3 scripts/stage-backup.test.py` som vanlig bruker med initdb, pg_ctl og klienter
i PATH på isolert Linux uten utgående nett. Den lager syntetisk WAL-database og privat
Postgres-klynge uten TCP, gjenoppretter i ny DB og kontrollerer rader. Testområdet beholdes.
`--sqlite-only` hopper over Postgres. `--guards-only` inkluderer også manglende socket.

1. For full øvelse bruker eier isolert maskin med sperret nett, DNS, webhooks, SMTP, cron,
   replikering og bakgrunnsarbeidere. Bruk syntetisk komplett sett i utvikling. Reell
   tilbakelegging fra verifisert kopi skjer kun i eiers isolerte miljø. Verifiser inventar og hash.
2. Bruk identisk Postgres-image, utvidelser og locale. Gjennomgå globals offline,
   kartlegg eksisterende systemroller og lokale tablespaces. Opprett bare manglende
   avhengigheter etter gjennomgang. Aldri spill globals blindt. Bruk ny tom database fra
   template0 med riktige eiere. Stopp ved eksisterende Auth/Storage-skjema eller rollekonflikt.
   Bruk eksplisitt lokal socket og `pg_restore --exit-on-error --single-transaction`
   med valgt tom mål-DB. Bevar ACL og eierskap. Ingen clean, reset eller migrering.
3. Kontroller skjemaer, radtall, RLS, rettigheter, relasjoner og objektkoblinger.
   Legg tilbake filer med riktige rettigheter. Kontroller SQLite integrity_check og koblinger
   til binærfiler. Bekreft nøkkeltilgang med syntetiske testverdier. Hold n8n, Auth,
   Storage og CMS avslått under datatesten. Ingen aktive arbeidsflyter eller automatisk oppstart.
4. Før DB-endringer kreves fersk, konsistent og verifisert lokal backup, isolert
   gjenoppretting av samme sett og prøvekjøring av endringen. Separat server gjenstår.
   En ekstern kopi anbefales før risikofylte endringer og er nødvendig for varig
   katastrofeberedskap. Inntil da kan vertstap eller kompromittering ramme alle kopier. Journalfør tidspunkt, snapshot-ID, inventardekning, versjoner,
   kontrollresultater, faktisk RPO/RTO, avvik, ansvarlig og godkjent tilbakeføringsplan.
   Stopp ved manglende bevis eller avvik.
