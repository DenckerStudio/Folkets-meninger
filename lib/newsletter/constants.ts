/** Likt svar ved påmelding — avslører ikke om e-posten allerede finnes. */
export const NEWSLETTER_SUBSCRIBE_OK_RESPONSE = {
  ok: true as const,
  message:
    'Hvis adressen kan brukes, får du en e-post med bekreftelseslenke innen kort tid.',
};