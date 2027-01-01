# RSS → stortingssak: kildebasert koblingsvurdering (ingen skriving)

I dag aksepterer `POST /api/ops/topic-signals/external` tomme/
`null`-verdier for `related_issue_ids` og lagrer innsendte ID-er uten å
slå opp referanser. Den kildebaserte avstemningslisten og eksisterende organisk
terskel bruker eksakt medlemskap i dette feltet. RSS-innlesingens aktive
n8n-flyt er ikke versjonert i repoet. Ingen automatisk koblingsfunksjon ble
funnet mellom disse stegene.

`createRssCaseMatcher` er et deterministisk, rent forslag til en separat
redaksjonell kontroll. Den leser/skriver ikke databaser, kaller ikke AI eller
eksterne tjenester, og brukes ennå ikke av noen produksjonsflyt. Alle resultater
har `reviewOnly: true` og `autoLink: false`.

## Kildegrunnlag og prioritet

- Bygg katalogen fra komplette offisielle sesjonslister, inkludert ferdige
  saker og andre saker utenfor avstemningsutvalget. Hent eksakt
  dokumentkobling fra offisiell saksmetadata; kun verifiserte dokument-URL-er
  kan inngå som aliaser. En avkortet liste med bare ventende saker er ikke
  grunnlag for entydighet. Dokument-URL-entydighet krever i tillegg
  fullstendig kontroll av publikasjonene for alle relevante saker
  (`publicationCatalogueComplete`). En liste med bare dokumentlenker
  til de ventende sakene skal ikke få denne tilliten.
- Eksakt offisiell HTTPS-sakslenke først; deretter unik dokument-URL eller
  komplett dokumentreferanse med type, nummer, bokstav og sesjon. Flere
  mulige saker, fremmede sak-ID-er, ufullstendig referanse eller motstridende
  koblinger holdes tilbake. Ikke slå opp ukjente nettsteds-URL-er i denne
  funksjonen.
- Hvis ingen eksakt referanse finnes: samme ordnete fireordsfrase i både
  RSS-overskrift og avgrenset hovedartikkel fra samme kilde, unik i komplett
  katalog og med minst to særpregede ord. Dette er kun `title_candidate`,
  ikke en etablert sakskobling. Ikke forsøk dette fra bare overskrift,
  modellgenerert sammendrag eller nettstedets navigasjon/relaterte lenker.
- Artikler kan handle om flere saker eller bruke kildehenvisninger til
  bakgrunn. Også `exact_*`-resultater trenger redaksjonell gjennomgang før
  eventuell lagring. Ingen resultater betyr ikke at det mangler omtale.

## Utrulling og evaluering

1. Første steg er en skrivebeskyttet prøvekjøring av de siste RSS-radene og
   komplett offisiell katalog. Returner bare aggregerte antalldata per
   utfall/avslagsgrunn og et begrenset utvalg kildebegrunnede forslag.
   Eksisterende ID-er endres ikke. Artikkeltekst og lenker må bindes til
   verifisert kilde ved egen sikker henting før de gis til matcher.
2. Mål presisjon på et manuelt fasitsjekket, uavhengig sett av faktiske
   koblingsforslag og negative/uklare tilfeller. Mål dekning separat; ingen
   minimumsdekning som tvinger fram koblinger.
3. Om dette senere skal lagres, opprett et separat, sporbasert
   redaksjonelt koblingsgrunnlag med verifisert kilde/årsak, matcher-versjon,
   tidspunkt og redaksjonell status. Ikke bruk `title_candidate` som
   `related_issue_ids`, og ikke tell ubekreftede koblinger i organisk
   bredde, avstemningsterskel, varsel eller publiseringsflyt. Eventuell
   senere endring av terskel eller eksisterende signalrader krever særskilt
   gjennomgang og godkjenning.

Offentlig omtale er et signal om mulig tematisk relevans, ikke om hvem som
er enig eller uenig, antall innbyggere eller oppslutning. Ingen individuell
brukerdata, profilering eller automatisk publisering.
