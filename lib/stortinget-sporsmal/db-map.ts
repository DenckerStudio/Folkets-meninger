import type { StortingetSporsmal } from '@/lib/stortinget-sporsmal';
import {
  sporsmalTypeFromDb,
  type StortingetSporsmalDbRow,
  type StortingetSporsmalFollowup,
} from '@/lib/stortinget-sporsmal/db-types';

function splitRepresentantNavn(full: string | null | undefined): {
  fornavn?: string;
  etternavn?: string;
} {
  const trimmed = full?.trim();
  if (!trimmed) return {};
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return { etternavn: parts[0] };
  return { fornavn: parts.slice(0, -1).join(' '), etternavn: parts[parts.length - 1] };
}

function parseEmner(raw: unknown): Array<{ navn?: string; er_hovedemne?: boolean }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ navn?: string; er_hovedemne?: boolean }> = [];
  for (const entry of raw) {
    if (typeof entry === 'string' && entry.trim()) {
      out.push({ navn: entry.trim() });
      continue;
    }
    if (entry && typeof entry === 'object' && 'navn' in entry) {
      const navn = typeof (entry as { navn?: unknown }).navn === 'string' ? (entry as { navn: string }).navn : undefined;
      if (navn?.trim()) {
        out.push({
          navn: navn.trim(),
          er_hovedemne: Boolean((entry as { er_hovedemne?: unknown }).er_hovedemne),
        });
      }
    }
  }
  return out;
}

function parseFollowups(raw: unknown): StortingetSporsmalFollowup[] {
  if (!Array.isArray(raw)) return [];
  const out: StortingetSporsmalFollowup[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const text = typeof (entry as { text?: unknown }).text === 'string' ? (entry as { text: string }).text.trim() : '';
    if (!text) continue;
    out.push({
      text,
      speaker:
        typeof (entry as { speaker?: unknown }).speaker === 'string'
          ? (entry as { speaker: string }).speaker
          : null,
      speaker_name:
        typeof (entry as { speaker_name?: unknown }).speaker_name === 'string'
          ? (entry as { speaker_name: string }).speaker_name
          : null,
      kind: typeof (entry as { kind?: unknown }).kind === 'string' ? (entry as { kind: string }).kind : null,
    });
  }
  return out;
}

export function mapStortingetSporsmalDbRow(row: StortingetSporsmalDbRow): StortingetSporsmal {
  const fraNavnParts = splitRepresentantNavn(row.sporsmal_fra_navn);
  const type = sporsmalTypeFromDb(row.sporsmal_type);
  const followups = parseFollowups(row.followups);

  return {
    id: String(row.id),
    tittel: row.title,
    sporsmal: row.question_text,
    theme: null,
    status: row.status ?? undefined,
    type,
    datert_dato: row.datert_dato ?? undefined,
    sendt_dato: row.datert_dato ?? undefined,
    besvart_dato: row.besvart_dato ?? undefined,
    sesjon_id: row.sesjon_id,
    begrunnelse: row.begrunnelse ?? undefined,
    answer_text: row.answer_text ?? undefined,
    followups: followups.length > 0 ? followups : undefined,
    referat_id: row.referat_id ?? undefined,
    legacy_id: row.legacy_id ?? undefined,
    emne_liste: parseEmner(row.emner),
    sporsmal_fra: row.sporsmal_fra_id || row.sporsmal_fra_navn
      ? {
          id: row.sporsmal_fra_id ?? undefined,
          fornavn: fraNavnParts.fornavn,
          etternavn: fraNavnParts.etternavn,
          parti: row.sporsmal_fra_parti ? { navn: row.sporsmal_fra_parti } : undefined,
        }
      : undefined,
    sporsmal_til_minister_tittel: row.sporsmal_til_navn ?? undefined,
    besvart_av_minister_tittel:
      row.besvart_av_tittel ?? row.besvart_av_navn ?? undefined,
    related_issue_ids: row.related_issue_ids ?? undefined,
  };
}