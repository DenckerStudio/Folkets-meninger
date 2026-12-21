import { formatLongDate } from '@/lib/format/date';
import { parseStortingetDate } from '@/lib/stortinget-horinger';
import type { SporsmalType } from '@/lib/stortinget';
import type { StortingetSporsmalFollowup } from '@/lib/stortinget-sporsmal/db-types';

export type StortingetSporsmal = {
  id?: string | number;
  legacy_id?: number;
  tittel?: string;
  /** Full question body when Stortinget provides it separately from `tittel`. */
  sporsmal?: string;
  begrunnelse?: string;
  answer_text?: string;
  followups?: StortingetSporsmalFollowup[];
  referat_id?: string;
  related_issue_ids?: string[];
  /** Optional curated grouping label from a future backfill column. */
  theme?: string | null;
  status?: string | number;
  type?: string;
  sendt_dato?: string;
  datert_dato?: string;
  besvart_dato?: string;
  sporsmal_nummer?: number;
  sesjon_id?: string;
  sporsmal_fra?: {
    fornavn?: string;
    etternavn?: string;
    id?: string;
    parti?: { id?: string; navn?: string };
    fylke?: { navn?: string };
  };
  sporsmal_til_minister_tittel?: string;
  besvart_av_minister_tittel?: string;
  emne_liste?: Array<{ navn?: string; er_hovedemne?: boolean }>;
};

export function sporsmalTypeLabel(type: SporsmalType): string {
  if (type === 'sporretimesporsmal') return 'Spørretimespørsmål';
  if (type === 'interpellasjoner') return 'Interpellasjoner';
  return 'Skriftlige spørsmål';
}

export function formatSporsmalStatus(status: string | number | undefined): string | null {
  if (status === undefined || status === null || status === '') return null;
  const labels: Record<string, string> = {
    '1': 'Registrert',
    besvart: 'Besvart',
    ubesvart: 'Ubesvart',
    under_behandling: 'Under behandling',
    avsluttet: 'Avsluttet',
  };
  const key = String(status).toLowerCase();
  return labels[key] ?? key.replace(/_/g, ' ');
}

/** Ekstra statusmerke — skjul «Registrert»/«Besvart» når svar-badge allerede viser det. */
export function getSporsmalSecondaryStatusLabel(
  status: string | number | undefined,
  options: { besvart: boolean },
): string | null {
  const label = formatSporsmalStatus(status);
  if (!label) return null;
  const key = String(status).toLowerCase();
  if (options.besvart && (key === '1' || key === 'registrert' || key === 'besvart')) {
    return null;
  }
  return label;
}

export function formatSporsmalDate(value: unknown): string | null {
  const date = parseStortingetDate(value ? String(value) : undefined);
  if (!date || date.getFullYear() < 1970) return null;
  return formatLongDate(date);
}

/** Kort visningstittel (lister, metadata) — avkortet ved behov. */
export function getSporsmalTitle(item: StortingetSporsmal): string {
  const raw = item.tittel || item.sporsmal;
  if (!raw) return item.id ? `Spørsmål ${item.id}` : 'Spørsmål';
  return raw.length > 200 ? `${raw.slice(0, 200).trim()}…` : raw;
}

/** Hele spørsmålsteksten uten avkorting (detaljside). */
export function getSporsmalQuestionBody(item: StortingetSporsmal): string {
  const body =
    (typeof item.sporsmal === 'string' && item.sporsmal.trim()) ||
    (typeof item.tittel === 'string' && item.tittel.trim()) ||
    '';
  return body;
}

export function getSporsmalDetailHeading(item: StortingetSporsmal): string {
  const title = item.tittel?.trim();
  if (title) return title;
  const body = getSporsmalQuestionBody(item);
  if (!body) return item.id ? `Spørsmål ${item.id}` : 'Spørsmål';
  return body.length > 200 ? `${body.slice(0, 200).trim()}…` : body;
}

export function getSporsmalFraNavn(item: StortingetSporsmal): string | null {
  const fra = item.sporsmal_fra;
  if (!fra?.fornavn && !fra?.etternavn) return null;
  return [fra.fornavn, fra.etternavn].filter(Boolean).join(' ');
}

export function isSporsmalBesvart(item: StortingetSporsmal): boolean {
  return Boolean(item.besvart_dato && formatSporsmalDate(item.besvart_dato));
}

export function getSporsmalEmner(item: StortingetSporsmal): string[] {
  return (item.emne_liste ?? [])
    .map((e) => e.navn)
    .filter((n): n is string => Boolean(n));
}

export async function findSporsmalById(id: string, sesjonId: string): Promise<{ item: StortingetSporsmal; type: SporsmalType } | null> {
  const { isStortingetSporsmalDbPopulated, findSporsmalByIdFromDb } = await import(
    '@/lib/stortinget-sporsmal/db-read'
  );
  if (await isStortingetSporsmalDbPopulated()) {
    const fromDb = await findSporsmalByIdFromDb(id);
    if (fromDb) return fromDb;
  }

  const { getSporsmalListe } = await import('@/lib/stortinget');
  for (const type of ['skriftligesporsmal', 'sporretimesporsmal', 'interpellasjoner'] as const) {
    const list = await getSporsmalListe({ type, sesjonId, nextRevalidateSeconds: 3600 });
    const match = list.find((q) => String(q.id) === String(id));
    if (match) return { item: match as StortingetSporsmal, type };
  }
  return null;
}
