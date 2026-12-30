/** Utfyllende personvern-tekst for personalisering vs anonym statistikk (personvernsiden). */

export const PRIVACY_PERSONALIZATION_ACCOUNT_SECTION = {
  title: 'Personalisering knyttet til kontoen din',
  body:
    'Hvis du velger å svare, lagrer vi temaer du er interessert i, hvor mye du kan om politikk (skala 1–5), og hva du vil bruke Folkets Meninger til. Dette knyttes til kontoen din for å prioritere saker, tilpasse hjelp (for eksempel begrepsforklaringer) og vektlegge deler av omvisningen. Du kan se og slette disse svarene under Min side → Innstillinger. Vi spør aldri om partipreferanse eller hva du stemmer.',
} as const;

export const PRIVACY_PERSONALIZATION_ANONYMOUS_SECTION = {
  title: 'Anonym registreringsstatistikk',
  body:
    'Valgfrie svar om hvordan du fant oss (med eventuell kort fritekst når du velger «Annet»), fylke og aldersgruppe sendes som egne rader uten bruker-ID, e-post, IP-adresse eller nøyaktig tidspunkt — bare en måned-bucket. Innslagene kan ikke leses tilbake per person, og de brukes kun til aggregerte tall internt (minimum gruppestørrelse 5 før vi viser andeler). Dobbel innsending hindres bare i nettleseren din; vi kobler ikke flere innslag til samme konto på serveren.',
} as const;