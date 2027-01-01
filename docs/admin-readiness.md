# Tilgjengelighet i fm-admin

Offentlig GET /api/health er fortsatt en statisk prosessjekk. Den gjør ingen
avhengighetskall. GET /api/admin/readiness krever en innlogget administrator
og brukes separat. Ingen endring av lastbalanserer eller planlagte jobber.

- 401/403 gir ingen driftsdetaljer. Hvis tilgang ikke kan avklares innen to
  sekunder, returneres 503 uten avhengighetssjekk.
- 200 ready betyr at begge studiokildene og arkivkolonnene kunne leses, og at
  PostgREST oppga en POST-operasjon med responsdefinisjon under eksakt
  `paths['/rpc/change_godkjenning_archive'].post` i OpenAPI. GET av
  `/rest/v1/` bruker service-rollen og Accept `application/openapi+json`.
  Dokumentet leses bare på serveren med grense på 8 MiB etter dekomprimering.
  Det sendes ingen forespørsel til selve RPC-en. Dette tester hverken
  signatur, skriverettigheter eller utføring av funksjonen.
- publishingCandidates er present eller empty for SoMe og nyhetsbrev med
  til_godkjenning, tom eller manglende ekstern referanse og begge arkivfelt
  null. Det er en stikkprøve før øvrig filtrering. Ingen telling av samlet kø.
- Uavklart avhengighet, manglende skjema, ugyldig eller for stor OpenAPI-beskrivelse eller tidsavbrudd
  gir 503 degraded med unknown og Retry-After på 30 sekunder. De fire
  parallelle kontrollene har en felles frist på to sekunder etter autorisasjon.

Kontrollen verifiserer ikke CMS, n8n, øvrige køadaptere eller synkronisering
mellom arkiv og kilde. Dagens samlede kø kan fortsatt utelate kilder som
returnerer tomme lister ved feil. Ikke bruk ready som bevis på komplett kø.
