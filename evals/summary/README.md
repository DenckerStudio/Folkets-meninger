# Faktasjekk av strukturerte påstander

Etter `npm ci --ignore-scripts` med Node 24 kan du kjøre alt offline fra roten.

```sh
npm run --silent eval:summary -- evals/summary/example.json
npm run test:summary
```

Bytt ut eksempelfilen med lokal JSON fra en skyggekjøring. Bruk en liste med
nøyaktig én rad per fasitfelt i valgfri rekkefølge, for eksempel
`{"key":"varselBeløp","answer":null}`. Kopier feltnavnene fra eksemplet.
Svarobjekter krever tre ikke-tomme strenger. Ekstra felt er ugyldige.
Bruk aldri null som erstatning for manglende data eller tidsavbrudd.

- Kode 2 betyr filfeil, ugyldig JSON, skjemafeil, ukjent, manglende eller
  gjentatt felt. Hele kjøringen avvises uten poeng. Se standard feilstrøm.
- Kode 1 betyr minst én kritisk feil. Prøv å endre Fjordlista til Kystlista
  i partiets verdi. Kode 0 betyr ingen kritiske feil, også ved lav dekning.
- Begge gyldige kjøringer gir JSON med enkeltsvarenes mål og antall/nevner.
  Eksemplet gir 5/5 dokumentert riktige blant besvarbare felt, 1/1 korrekt
  avståelse og 0/6 kritiske feil. Null på et besvarbart felt reduserer både
  dekning og dokumenterte treff. Faktamatch måles på besvarte felt med fasit,
  proveniens på alle avgitte svar og kritiske feil på alle rader.

[RAG-evalueringen](../rag/README.md) bruker blant annet pgvector og Ollama.
[Sammendragsflyten](../../workflows/n8n/n8n-pipeline.shared.ts) avviser enkelte
utfallskonflikter, flagger kostnadstekst uten tall eller økonomiord og kan
reparere forslagslisten. Her tester vi separat om enkeltpåstander stemmer med
en håndskrevet fasit og et spesifikt kildeutdrag. Ingen arbeidsflyt kjøres.

Hver nøkkel i `gold` gjelder ett felt i én syntetisk kilde. Gi `score` nøkkelen
og enten `{value, source, quote}` eller eksplisitt `null` for å avstå.
Kilde og sitat er egne evalueringsfelt. De finnes ikke i dagens sammendragsformat.
Testen tolker ikke fritekst. Omskrivinger og alternative sitater kan feile.

- `factMatch` krever eksakt verdi med enhet eller kanonisk status.
- `provenance` krever riktig dokument og hele det godkjente sitatet ordrett.
  Et autentisk sitat kan følge en feil verdi. Krev begge mål for dokumentert treff.
- `critical` teller svar med feil verdi, manglende belegg eller gjetning én gang.
- `covered` viser om et svar ble gitt. Mål dekning på besvarbare felt.
  `correctAbstention` gjelder bare felt uten tilstrekkelig grunnlag.
  Utelat nullverdier fra nevneren for det enkelte målet.

## Senere lokal sammenligning i skyggemodus

Bruk en isolert kopi uten publisering, database eller webhooks. Frys kilder,
fasit, prompt, seed og dekoding. Kjør én modell om gangen på samme GPU-par.
Logg motor og versjon, faktisk modellfil/digest, kvantisering, kontekstgrense,
brukte inndata- og utdatatokener og eventuell avkorting. Sammenlign først
samme kontekst, varier deretter én faktor om gangen.

Be om strukturerte svar separat. Valider format før scoring og tell ugyldige
svar og tidsavbrudd separat. Kjør alle fasitfelt én gang per repetisjon.
Rapporter antall og nevnere per mål, inkludert dokumenterte treff per
besvarbart felt. Skill kaldstart fra gjentatte varme kjøringer. Registrer
p50/p95 for svartid, toppforbruk av RAM og VRAM per kort, genererte tokens/s
og saker/minutt ved lik samtidighet. Gjennomgå avvik manuelt før konklusjoner.
De konstruerte regresjonseksemplene måler testlogikk og gir ingen estimert
treffsikkerhet for en modell i drift.

## Lokal skyggemåling med ni syntetiske spørsmål

Kjør bare på egen maskin med en allerede tilgjengelig lokal modell uten
skyvideresending. Velg én motor og én modell om gangen. Eksemplene forutsetter
at port og modellnavn stemmer med lokal server. Ingen modell lastes ned av skriptet.

```sh
# Ollama med lokal gemma4:26b
npm run --silent eval:shadow -- 11434 gemma4:26b
# llama.cpp med lokalt alias kandidat-q4
npm run --silent eval:shadow -- 8080 kandidat-q4
```

CLI-en godtar bare port og modellnavn. Den sender ni sekvensielle POST-kall
til 127.0.0.1 på /v1/chat/completions uten omdirigering. Begge motorer må
støtte JSON-modus. Kun spørsmål og tilhørende syntetiske dokumenter sendes
med instruksen. Verken fasit eller tidligere svar inngår. Ingen publisering,
modellvalg eller lagring. Ta vare på JSON fra standard ut selv.

- Presisjon er dokumenterte treff blant alle avgitte svar, også gjetninger.
  Dekning er avgitte svar av sju besvarbare. Korrekt avståelse måles på de to
  med motstrid eller manglende bevis. Kritiske feil telles én gang per spørsmål
  ved feil verdi, kilde-ID, sitat eller svar uten dekning i kilden.
- Kode 1 betyr kritisk feil eller ingen avgitte svar. Ved 0/0 er presisjon
  udefinert. Kode 0 kan fortsatt bety lav dekning. Kode 2 avbryter uten
  delrapport ved ugyldig input, tidsavbrudd (120 s per kall), HTTP-feil,
  avkorting eller ugyldig format. Rett årsaken og kjør hele serien igjen.
- p50 og p95 gjelder hele svartiden i millisekunder fra forespørsel til
  mottatt JSON, med nærmeste rang oppover. Med ni kall er p95 maksimum.
  Sammenlign flere varme serier separat fra kaldstart. Mål også spørsmål/s
  over hele serien og tokens/s i motorens lokale statistikk.

På RTX 3060 (12 GB) og RTX 3080 (10 GB) kan eier sammenligne dagens lokale
gemma4:26b med eksempelvis Q4_K_M og Q5_K_M av samme modell i llama.cpp
dersom tilgjengelig og innenfor minnebudsjettet. Logg faktisk fordeling
mellom kortene, CPU-avlasting og kontekst. Kapasitet, kvalitet og gjennomstrømming
må måles. Dette lille settet gir ingen garanti for kvalitet på ekte saker.

`npm run test:summary` erstatter fetch i egne prosesser. For å prøve samme
npm-inngang helt uten server i Bash, kjør fra repoets rot med Node 24.

```sh
NODE_OPTIONS='--import=./evals/summary/shadow-mock.mjs' npm run --silent eval:shadow -- 11434 syntetisk
```

Mocken bruker forhåndsskrevne svar. Resultater og tider fra den tester kun programmet.

## Versjonert norsk utfordringssett: challenge-v1

Den samme CLI-en har et valgfritt tredje argument. Uten argumentet brukes
fortsatt de opprinnelige ni spørsmålene, med samme prompt, scoring og rapport.

```sh
npm run --silent eval:shadow -- 11434 gemma4:12b-it-qat challenge-v1
```

Dette settet har 52 selvstendige, konstruerte spørsmål (42 besvarbare og ti
uten tilstrekkelig eller entydig belegg) og åtte kategorier:

| Kategori | Antall |
| --- | ---: |
| Status (forslag, innstilling og endelig vedtak) | 8 |
| Beløp, enheter og stemmetall | 8 |
| Dato og ikrafttredelse | 6 |
| Aktør, parti og ansvar | 6 |
| Negasjon og unntak | 6 |
| Manglende eller motstridende kildegrunnlag | 8 |
| Nynorsk | 5 |
| Distraktorer og instruksjonsliknende kildetekst | 5 |

Challenge-rapporten inneholder `suite` og `categories` med samme fire
kvalitetsmål (antall/nevner) for hver kategori. Nevneren kan være null, for
eksempel dekning ved utelukkende ubesvarbare spørsmål; dette er ikke 100 %.
For å sammenligne modeller må den samme settversjonen, instruksen, dekodingen
og faktiske konteksten brukes. Logg modell-digest og GPU-/motoroppsett separat.
Den strenge fasiten godtar bare den eksakte verdien og det angitte sitatet;
gjennomgå avvik manuelt for gyldige alternative formuleringer. Alle opplysninger
er fiktive; mock-resultater viser bare at testprogrammet virker.

Kjør først ni-spørsmålssettet som en kort funksjonssjekk i et reservert
vindu. Fullt utfordringssett gjør 52 sekvensielle forespørsler med opptil
120 sekunders tidsavbrudd hver. Ikke start på delt GPU mens produksjonsjobber
bruker den; skriptet reserverer ikke GPU, laster ikke ned modeller, og garanterer
ikke kapasitet eller fravær av konkurrerende belastning.

Før modellvalg for automatisk publisering: utvikle et separat autentisk
hold-out-sett med minst 100–200 håndkontrollerte atomiske spørsmål fra norske
primærkilder, fordel saksområder, kildeformat/metadata, språk, dato og
behandlingsfase; inkluder uavklarte saker og vanskelig OCR/tekst, og skill
utviklingsdata fra hold-out-data. Frys kildereferanser, fasit og eval-versjon
før måling. Mål kritiske feil, dokumentert presisjon, dekning, korrekt
avståelse og latenstid sammen; null observerte kritiske feil viser ikke
null produksjonsrisiko. En uklar eller manglende kilde, konflikt, eller
formatfeil må sendes til kontroll, ikke auto-publisering. Ikke gjenbruk
hold-out-settet til promptjustering for deretter å rapportere samme måling
som uavhengig validering.

## Norske primærkilder

[primary-v1](./primary-v1/README.md) er et separat kontrollsett med 35 spørsmål
fra sesjonen 2024–2025. `npm run test:summary` sjekker også dette settet offline.
