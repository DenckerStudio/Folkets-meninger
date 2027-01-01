# Lokal reserve for ratebegrensning

Postgres er førstevalg ved konfigurert tjenestetilgang. En gyldig beslutning fra
check_api_rate_limit gjelder direkte, også ved avslag. Omdirigering følges aldri.
Ugyldige data, andre suksesskoder enn 200 og 4xx gir avslag uten lokal kvote.

Manglende konfigurasjon, nettverksfeil, tidsavbrudd (2,5 sekunder) og 5xx bruker
lokale tellere. Den lokale reserven er begrenset til én prosess eller isolert
modulinstans. Replikaer og omstarter kan gi separate kvoter. Lokal og delt tilstand
synkroniseres ikke. Et tidsavbrudd kan komme etter en registrert telling i databasen.
Dette gir ingen garanti om global begrensning under feil.

- Høyst 10 000 nøkler per instans med opptil 512 tegn per nøkkel. Samme vindu
  og grense som innringer angir. Eksisterende vinduer forlenges ikke ved treff.
- En min-heap med én oppføring per nøkkel holder tidligste utløp først.
  Inntil åtte utløpte tellere fjernes per kall. Ved større samtidige utløp
  kan en eksisterende nøkkel fornyes på stedet. Ingen bakgrunnsjobb.
- Når alle plassene er aktive, avvises nye nøkler. Ventetiden i sekunder
  rundes opp til første utløp og avgrenses til 1–60 sekunder. Også legitime
  nye klienter kan bli avvist. Aktive tellere beholder forbruk og frist.
- Varsler med prefikset `[rate-limit] degraded` inneholder bare modus og en
  fast årsakskode. Høyst ett varsel per årsak per minutt per instans.
  `capacity` betyr avvist ny nøkkel. `invalid` og `rejected` betyr avslag
  uten lokal reserve. Varsler er ikke en fullstendig telling av hendelser.
