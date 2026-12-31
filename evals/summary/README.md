# Faktasjekk av strukturerte påstander

Kjør `npm run eval:summary` fra roten etter `npm ci --ignore-scripts` med Node 24.
Kjøringen er offline. Hver rad skriver målene som JSON. Avvik fra forventet
klassifisering gir feilstatus, også når et bevisst feilaktig svar slipper gjennom.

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
