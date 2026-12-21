import type { SporsmalType } from '@/lib/stortinget';

export type StortingetSporsmalDbType = 'skriftlig' | 'sporretime' | 'interpellasjon';

export type StortingetSporsmalFollowup = {
  speaker?: string | null;
  speaker_name?: string | null;
  text: string;
  kind?: string | null;
};

export type StortingetSporsmalDbRow = {
  id: number;
  legacy_id: number | null;
  sesjon_id: string;
  sporsmal_type: StortingetSporsmalDbType;
  status: string | null;
  title: string;
  question_text: string;
  begrunnelse: string | null;
  answer_text: string | null;
  followups: StortingetSporsmalFollowup[] | null;
  referat_id: string | null;
  sporsmal_fra_id: string | null;
  sporsmal_fra_navn: string | null;
  sporsmal_fra_parti: string | null;
  sporsmal_til_id: string | null;
  sporsmal_til_navn: string | null;
  besvart_av_id: string | null;
  besvart_av_navn: string | null;
  besvart_av_tittel: string | null;
  datert_dato: string | null;
  besvart_dato: string | null;
  emner: unknown;
  related_issue_ids: string[] | null;
  synced_at: string;
  updated_at: string;
};

export function sporsmalTypeToDb(type: SporsmalType): StortingetSporsmalDbType {
  if (type === 'sporretimesporsmal') return 'sporretime';
  if (type === 'interpellasjoner') return 'interpellasjon';
  return 'skriftlig';
}

export function sporsmalTypeFromDb(type: StortingetSporsmalDbType): SporsmalType {
  if (type === 'sporretime') return 'sporretimesporsmal';
  if (type === 'interpellasjon') return 'interpellasjoner';
  return 'skriftligesporsmal';
}

export function stortingetReferatPublicUrl(sesjonId: string, referatId: string): string {
  const sesjon = sesjonId.trim();
  const ref = referatId.trim();
  return `https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/${encodeURIComponent(sesjon)}/${encodeURIComponent(ref)}/`;
}