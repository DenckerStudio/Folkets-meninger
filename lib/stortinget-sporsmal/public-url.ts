/** Offentlig Stortinget-URL for skriftlig spørsmål (Dokument 15 / qnid). */
export function stortingetSkriftligSporsmalPublicUrl(sporsmalId: number | string): string {
  const id = String(sporsmalId).trim();
  return `https://www.stortinget.no/no/Saker-og-publikasjoner/Sporsmal/Skriftlige-sporsmal-og-svar/Skriftlig-sporsmal/?qnid=${encodeURIComponent(id)}`;
}