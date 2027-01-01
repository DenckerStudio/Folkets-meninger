# primary-v1 · norske primærkilder

Dette er et fryst kontrollsett for kildebaserte svar på enkeltspørsmål.
Det måler lesing av avgrensede utdrag. Det måler verken dokumentgjenfinning,
dagens rettstilstand eller generell treffsikkerhet i produksjon.

## Bruk

Kjør `npm run test:summary` fra roten etter installasjon. Ingen nettverkstilgang
eller modell er nødvendig. De to eksisterende CLI-settene er uendret.

- [questions.json](questions.json) kobler hvert spørsmål til én kategori og en liste med utdrags-ID-er.
- [sources.json](sources.json) gir hver ID dokument-ID, nøyaktig URL, hentedato, sted og tekst.
  Flere utdrag kan vise til samme dokument. Voteringer identifiseres med voterings-ID innenfor sakens URL.
- [inputs.ts](inputs.ts) eksporterer `primaryInputs`. Bruk bare `question` og `documents`
  fra én rad om gangen ved senere måling. Behold `id` lokalt for sammenstilling.
- [gold.json](gold.json) er separat fasit. `source` er utdrags-ID og `quote` er hele
  utdraget uten dokument-ID og stedsangivelse. `value` er en streng med kildens skrivemåte,
  også for tall og JSON-verdiene `"true"` og `"false"`. Rader med `constructed: true`
  krever eksplisitt avståelse (send `null` som forventet svar til `scoreEvidence`).
  Manglende svarrad og teknisk feil er ikke avståelse.

Hold settet utenfor promptutvikling, trening og eksempler. Spørsmålene ble laget
direkte fra kildene uten modellkjøringer eller gjenbruk av de syntetiske sakene.
Spørsmål med felles kilder er korrelerte. Utvalget dekker ulike saksfelt og partier,
men er lite og har ingen statistisk vekting. Ikke utled partienes stemmegivning
fra hvem som fremmet et forslag.

## Kildekontroll 1. januar 2027

Ved utarbeidingen ble utdragene lest i sammenheng og fasitverdiene kontrollert
mot de angitte feltene. Alle 21 URL-er ble deretter hentet på nytt. De 41 utdragene
ble sammenlignet med HTML-teksten eller feltet på riktig voteringsrad. Ingen
uavhengig menneskelig andregangskontroll eller evaluering av en modell er registrert.

| Spørsmål | Kontroll |
| --- | --- |
| P01–P03 | Prop. 107 S og Innst. 227 S. Skilt økningen i 2025, flerårsrammen og ny sum i kap. 1700 post 79. |
| P04–P07 | Prop. 143 S og Innst. 533 S. Lest avtaleperioden, omfanget og til-beløpene for post 51 og 79 i kap. 1151. |
| P08–P12 | Prop. 129 L, Innst. 519 L og Lovvedtak 123. Skilt statsråd, komité, første behandling, mål og ikrafttredelsesklausul. |
| P13–P15 | Lovvedtak 12 og 104. Skilt fødselsdato fra ikrafttredelse og kontrollert øvre aldersgrense i bokstav d. |
| P16–P21 | Dokument 8:182 S og 8:113 S, Innst. 320 S, 212 S, 274 S og 17 S. Lest forslagene, komiteenes tilrådinger, datering og låg sats. |
| P22–P31 | Kontrollert ni voterings-ID-er i sju saker. Sammenholdt tema med enkeltfelt for utfall eller stemmetall. Vedtatt tilråding kan bety avvist representantforslag. |
| P32–P34 | Konstruert manglende grunnlag. Vedtakene overlater datoen til Kongen. Bare motstemmer er vist for votering 23782. |
| P35 | Konstruert konflikt. To reelle alternative formuleringer av § 4 i Innst. 519 L har ulike mål. Ingen av dem er gitt forrang. Det er ingen påstand om motstrid i selve lovvedtaket. |

For ny kontroll, åpne URL-en og slå opp `locator`. I HTML erstattes tagger med
mellomrom, HTML-entiteter dekodes og sammenhengende blanktegn samles til ett
mellomrom. For JSON velges `sak_votering_liste` etter `votering_id`. Sitatet er ett
ordrett nøkkel/verdi-par. Hentedatoen gjelder kildekopien, ikke datoen for
vedtaket. CI kontrollerer struktur, referanser, sitater og kontrollsum på den
lagrede kildefilen. Endringer på eksterne nettsteder blir ikke oppdaget offline.
Ved ny innsamling skal kildekontrollen gjentas og settet versjoneres separat.
