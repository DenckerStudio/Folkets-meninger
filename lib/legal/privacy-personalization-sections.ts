/** Utfyllende personvern-tekst for personalisering vs anonym statistikk (personvernsiden). */

export const PRIVACY_PERSONALIZATION_ACCOUNT_SECTION = {
  title: 'Personalisering knyttet til kontoen din',
  body:
    'Hvis du velger å svare, lagrer vi temaer du er interessert i, hvor mye du kan om politikk (skala 1–5), og hva du vil bruke Folkets Meninger til. Dette knyttes til kontoen din for å prioritere saker og tilpasse hjelp (for eksempel begrepsforklaringer). Omvisningen viser alle hovedområdene — vi kan bare starte med det som matcher formålet ditt. Du kan se, endre og slette disse svarene under Min side → Innstillinger. Vi spør aldri om partipreferanse eller hva du stemmer.',
} as const;

export const PRIVACY_PERSONALIZATION_ANONYMOUS_SECTION = {
  title: 'Anonym registreringsstatistikk',
  body:
    'Valgfrie svar om hvordan du fant oss (inkludert valget «Annet», uten fritekst), fylke og aldersgruppe øker bare anonyme månedstall — uten bruker-ID, e-post, IP-adresse eller nøyaktig tidspunkt, kun måned. Svarene kan ikke leses tilbake per person, og brukes kun til aggregerte tall internt (minimum gruppestørrelse 5 før vi viser andeler). Vi lagrer svarene som tellere, ikke som sporbar rekkefølge, og hindrer flere innsendinger per konto på serveren (ikke bare i nettleseren).',
} as const;