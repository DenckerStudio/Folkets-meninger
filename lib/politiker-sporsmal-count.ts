/**
 * Felles telling av spørsmål i inneværende stortingssesjon for politikeroversikt og profil.
 * Matcher spørsmål stilt av politikeren (sporsmal_fra_id) og spørsmål til statsråder
 * (sporsmal_til_navn mot normalisert minister-tittel), ikke besvart_av_id alene.
 */

export type PolitikerSporsmalCountRow = {
  id: string;
  sporsmal_fra_id: string | null;
  sporsmal_til_navn: string | null;
};

/** Tittel som brukes i Stortingets data for «spørsmål til»-matching (f.eks. statsministeren). */
export function getMinisterSporsmalMatchTitle(
  tittel: string | undefined,
  erRegjeringsmedlem: boolean,
): string | null {
  if (!erRegjeringsmedlem) return null;
  const raw = (tittel || '').trim().toLowerCase();
  if (!raw) return null;
  if (raw === 'statsminister') return 'statsministeren';
  if (raw.endsWith('minister')) return `${raw}en`;
  return null;
}

export function politicianRelatesToSporsmalRow(
  row: PolitikerSporsmalCountRow,
  personId: string,
  ministerTitle: string | null,
): boolean {
  if (row.sporsmal_fra_id && String(row.sporsmal_fra_id) === personId) return true;
  if (ministerTitle) {
    const til = row.sporsmal_til_navn?.trim().toLowerCase();
    if (til && til === ministerTitle) return true;
  }
  return false;
}

export function countPolitikerSporsmalSesjon(
  rows: PolitikerSporsmalCountRow[],
  personId: string,
  ministerTitle: string | null,
): number {
  let count = 0;
  for (const row of rows) {
    if (politicianRelatesToSporsmalRow(row, personId, ministerTitle)) count += 1;
  }
  return count;
}

export function aggregateSporsmalSesjonCounts(
  rows: PolitikerSporsmalCountRow[],
  roster: Array<{ id: string | number; tittel?: string; erRegjeringsmedlem: boolean }>,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const rep of roster) {
    const id = String(rep.id);
    const ministerTitle = getMinisterSporsmalMatchTitle(rep.tittel, rep.erRegjeringsmedlem);
    const count = countPolitikerSporsmalSesjon(rows, id, ministerTitle);
    if (count > 0) out.set(id, count);
  }
  return out;
}