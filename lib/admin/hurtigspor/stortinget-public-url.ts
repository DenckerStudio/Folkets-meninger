/** Offentlig sak-side på stortinget.no (ikke data.stortinget.no JSON). */
export function stortingetPublicSakUrl(sakId: string): string {
  return `https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=${encodeURIComponent(sakId)}`;
}