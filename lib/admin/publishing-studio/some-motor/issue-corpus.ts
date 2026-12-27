import type { StortingetSakDetail } from '@/lib/stortinget';
import { formatNorwegianDateForDisplay } from '@/lib/format/date';
import { getLastPastVoteEventDate } from '@/lib/sak-voting-window';
import type { SakVotering } from '@/lib/alignment/types';
import { pickPrimaryVotering, voteringDecidedCount } from '@/lib/stortinget-voteringer';
import { fetchSakVoteringer } from '@/lib/stortinget-voteringer';
import {
  firstCompleteSentencesUpTo,
  isPublishingReadySomeBody,
} from '@/lib/admin/publishing-studio/some-motor/text-complete';
import {
  resolveSakMilestoneFromIssueData,
} from '@/lib/admin/publishing-studio/some-motor/sak-milestone';
import { getServiceSupabase } from '@/lib/supabase';

const MAX_SOME_CORPUS_CHARS = 6_500;

export type SomeMotorIssueRow = {
  id: string;
  title: string | null;
  summary: string | null;
  detail_json: unknown;
  voting_closes_at?: string | null;
  ferdigbehandlet?: boolean | null;
};

function clean(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized || null;
}

function detailFromRow(row: SomeMotorIssueRow): StortingetSakDetail | null {
  if (!row.detail_json || typeof row.detail_json !== 'object') return null;
  return row.detail_json as StortingetSakDetail;
}

function proposerLine(detail: StortingetSakDetail | null): string | null {
  const list = detail?.sak_opphav?.forslagstiller_liste;
  if (!Array.isArray(list) || list.length === 0) return null;
  const names = list
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const row = item as { fornavn?: string; etternavn?: string; parti?: { navn?: string } };
      const name = [row.fornavn, row.etternavn].filter(Boolean).join(' ').trim();
      if (!name) return null;
      return row.parti?.navn ? `${name} (${row.parti.navn})` : name;
    })
    .filter(Boolean);
  return names.length > 0 ? names.join(', ') : null;
}

function normalizeComparable(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

function isFormalInnstillingOnly(text: string, title: string): boolean {
  const a = normalizeComparable(text);
  const t = normalizeComparable(title);
  if (!a) return true;
  if (a === t) return true;
  return /^innstilling fra .+ om representantforslag/i.test(text);
}

function topicAfterOm(text: string): string | null {
  const normalized = text.replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
  const match = /\bom\s+(.+)$/i.exec(normalized);
  const topic = match?.[1]?.trim();
  return topic || null;
}

function shortProposerAttribution(detail: StortingetSakDetail | null): string | null {
  const list = detail?.sak_opphav?.forslagstiller_liste;
  if (!Array.isArray(list) || list.length === 0) return null;

  const partyNames = new Set<string>();
  const fullNames: string[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const row = item as { fornavn?: string; etternavn?: string; parti?: { navn?: string } };
    const name = [row.fornavn, row.etternavn].filter(Boolean).join(' ').trim();
    const party = clean(row.parti?.navn);
    if (party) partyNames.add(party);
    if (name) fullNames.push(name);
  }
  if (fullNames.length === 0) return null;

  if (partyNames.size === 1) {
    const party = [...partyNames][0];
    if (fullNames.length === 1) {
      return `${fullNames[0]} (${party})`;
    }
    return `Representanter fra ${party}`;
  }

  if (fullNames.length <= 2) {
    return `Stortingsrepresentantene ${fullNames.join(' og ')}`;
  }

  if (partyNames.size > 0 && partyNames.size <= 3) {
    return `Representanter fra ${[...partyNames].join(', ')}`;
  }

  return 'Stortingsrepresentanter';
}

function pickSuggestedSomeLead(candidates: string[], maxChars = 280): string {
  for (const raw of candidates) {
    const text = raw.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const lead = firstCompleteSentencesUpTo(text, maxChars);
    if (lead && isPublishingReadySomeBody(lead)) return lead;
  }
  return '';
}

function buildSuggestedLeadCandidates(args: {
  title: string;
  summary: string | null;
  detail: StortingetSakDetail | null;
  innstilling: string | null;
  vedtak: string | null;
  komite: string | null;
  votedAt: Date | null;
  votingClosesAt: string | null;
  primaryVoteringLine: string | null;
}): string[] {
  const { title, summary, detail, innstilling, vedtak, komite } = args;
  const korttittel = clean(detail?.korttittel);
  const topic =
    topicAfterOm(korttittel || '') ||
    topicAfterOm(title) ||
    topicAfterOm(innstilling || '') ||
    (summary && summary !== title ? summary : null);
  const attribution = shortProposerAttribution(detail);
  const out: string[] = [];

  if (vedtak && !isFormalInnstillingOnly(vedtak, title)) {
    out.push(vedtak);
  }

  if (summary && normalizeComparable(summary) !== normalizeComparable(title)) {
    out.push(summary);
  }

  if (topic) {
    if (attribution && komite) {
      out.push(
        `${attribution} har fremmet forslag om ${topic}. Forslaget behandles i ${komite}.`,
      );
    } else if (attribution) {
      out.push(`${attribution} har fremmet forslag om ${topic}.`);
    } else if (komite) {
      out.push(`${komite} behandler forslaget om ${topic}.`);
    }
  }

  if (args.primaryVoteringLine) {
    out.push(args.primaryVoteringLine);
  }

  if (args.votingClosesAt) {
    out.push(`Planlagt votering i Stortinget ${formatNorwegianDateForDisplay(args.votingClosesAt)}.`);
  }

  if (args.votedAt) {
    out.push(`Saken ble sist votert over ${formatNorwegianDateForDisplay(args.votedAt)}.`);
  }

  if (innstilling && !isFormalInnstillingOnly(innstilling, title)) {
    out.push(innstilling);
  }

  if (topic && komite) {
    out.push(`Komitéinnstillingen gjelder ${topic}. ${komite} behandler saken.`);
  }

  return out;
}

function formatVoteringLine(v: SakVotering): string {
  const forCount = v.antall_for ?? 0;
  const motCount = v.antall_mot ?? 0;
  const outcome = v.vedtatt === true ? 'vedtatt' : v.vedtatt === false ? 'forkastet' : 'ukjent utfall';
  const tema = clean(v.votering_tema) ?? 'Votering';
  return `${tema}: ${forCount} for og ${motCount} mot (${outcome}).`;
}

export async function fetchSomeMotorIssueRows(ids: string[]): Promise<Map<string, SomeMotorIssueRow>> {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  const map = new Map<string, SomeMotorIssueRow>();
  if (!unique.length || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return map;

  const service = getServiceSupabase();
  const { data } = await service
    .from('stortinget_issues')
    .select('id, title, summary, detail_json, voting_closes_at, ferdigbehandlet')
    .in('id', unique);
  for (const row of data ?? []) {
    const id = typeof row.id === 'string' ? row.id : '';
    if (!id) continue;
    map.set(id, {
      id,
      title: typeof row.title === 'string' ? row.title : null,
      summary: typeof row.summary === 'string' ? row.summary : null,
      detail_json: row.detail_json,
      voting_closes_at:
        typeof row.voting_closes_at === 'string' ? row.voting_closes_at : null,
      ferdigbehandlet:
        typeof row.ferdigbehandlet === 'boolean' ? row.ferdigbehandlet : null,
    });
  }
  return map;
}

export function sakMilestoneForIssueRow(
  row: SomeMotorIssueRow,
  now = new Date(),
  lookbackDays = 14,
): string {
  const detail = detailFromRow(row);
  return resolveSakMilestoneFromIssueData({
    detail,
    votingClosesAt: row.voting_closes_at ?? null,
    ferdigbehandlet: row.ferdigbehandlet ?? null,
    now,
    lookbackDays,
  });
}

export async function buildSomeMotorIssueCorpus(
  row: SomeMotorIssueRow,
  extras?: { trafficPageviews?: number; trafficPeriodLabel?: string },
): Promise<{ corpus: string; suggestedLead: string }> {
  const detail = detailFromRow(row);
  const title =
    clean(row.title) || clean(detail?.korttittel) || clean(detail?.tittel) || `Sak ${row.id}`;
  const parts: string[] = [`Stortingssak ${row.id}`, `Tittel: ${title}`];

  const summary = clean(row.summary) || clean(detail?.tittel);
  if (summary && summary !== title) parts.push(`Kort beskrivelse: ${summary}`);
  const henvisning = clean(detail?.henvisning);
  if (henvisning) parts.push(`Dokumentreferanse: ${henvisning}`);
  const komite =
    typeof detail?.komite === 'string' ? clean(detail.komite) : clean(detail?.komite?.navn);
  if (komite) parts.push(`Komité: ${komite}`);
  const proposers = proposerLine(detail);
  if (proposers) parts.push(`Forslagstillere / regjeringsforslag: ${proposers}`);
  const innstilling = clean(detail?.innstillingstekst);
  if (innstilling) parts.push(`Innstillingstekst: ${innstilling}`);
  const vedtak = clean(detail?.kortvedtak) || clean(detail?.vedtakstekst);
  if (vedtak) parts.push(`Vedtak: ${vedtak}`);

  const votedAt = getLastPastVoteEventDate(detail, new Date());
  if (votedAt) {
    parts.push(`Siste votering i saksgangen: ${formatNorwegianDateForDisplay(votedAt)}`);
  }

  if (row.voting_closes_at) {
    parts.push(
      `Planlagt votering i Stortinget: ${formatNorwegianDateForDisplay(row.voting_closes_at)}`,
    );
  }

  if (extras?.trafficPageviews != null && extras.trafficPeriodLabel) {
    parts.push(
      `Trafikk på Folkets Meninger (${extras.trafficPeriodLabel}): ${extras.trafficPageviews.toLocaleString('nb-NO')} sidevisninger`,
    );
  }

  let voteringer: SakVotering[] = [];
  try {
    voteringer = await fetchSakVoteringer(row.id);
  } catch {
    voteringer = [];
  }
  const primary = pickPrimaryVotering(voteringer);
  const primaryVoteringLine =
    primary && voteringDecidedCount(primary) > 0 ? formatVoteringLine(primary) : null;
  if (primaryVoteringLine) {
    parts.push(`Stemmeresultat: ${primaryVoteringLine}`);
  }

  let corpus = parts.join('\n');
  if (corpus.length > MAX_SOME_CORPUS_CHARS) {
    corpus = `${corpus.slice(0, MAX_SOME_CORPUS_CHARS)}\n[... avkortet ...]`;
  }

  const leadCandidates = buildSuggestedLeadCandidates({
    title,
    summary: summary && summary !== title ? summary : null,
    detail,
    innstilling,
    vedtak,
    komite,
    votedAt: votedAt ? new Date(votedAt) : null,
    votingClosesAt: row.voting_closes_at ?? null,
    primaryVoteringLine,
  });
  const suggestedLead =
    pickSuggestedSomeLead(leadCandidates, 280) ||
    pickSuggestedSomeLead(
      [
        komite && topicAfterOm(title)
          ? `${komite}: ${topicAfterOm(title)}.`
          : `${title.replace(/[.!?]+$/, '')} — se dokumenter og stem på Folkets Meninger.`,
      ],
      280,
    );

  return { corpus, suggestedLead };
}

export async function buildCorpusMapForIssueIds(
  ids: string[],
  extrasById?: Map<string, { trafficPageviews?: number; trafficPeriodLabel?: string }>,
): Promise<
  Map<string, { corpus: string; suggestedLead: string; title: string; sakMilestone: string }>
> {
  const rows = await fetchSomeMotorIssueRows(ids);
  const out = new Map<
    string,
    { corpus: string; suggestedLead: string; title: string; sakMilestone: string }
  >();
  await Promise.all(
    [...rows.entries()].map(async ([id, row]) => {
      const built = await buildSomeMotorIssueCorpus(row, extrasById?.get(id));
      const title =
        clean(row.title) ||
        clean(detailFromRow(row)?.korttittel) ||
        clean(detailFromRow(row)?.tittel) ||
        `Sak ${id}`;
      const sakMilestone = sakMilestoneForIssueRow(row);
      out.set(id, { ...built, title, sakMilestone });
    }),
  );
  return out;
}