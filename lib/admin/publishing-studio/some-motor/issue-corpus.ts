import type { StortingetSakDetail } from '@/lib/stortinget';
import { formatDateNb } from '@/lib/stortinget-horinger';
import { getLastPastVoteEventDate } from '@/lib/sak-voting-window';
import type { SakVotering } from '@/lib/alignment/types';
import { pickPrimaryVotering, voteringDecidedCount } from '@/lib/stortinget-voteringer';
import { fetchSakVoteringer } from '@/lib/stortinget-voteringer';
import { firstCompleteSentencesUpTo } from '@/lib/admin/publishing-studio/some-motor/text-complete';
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
    parts.push(`Siste votering i saksgangen: ${formatDateNb(votedAt)}`);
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
  if (primary && voteringDecidedCount(primary) > 0) {
    parts.push(`Stemmeresultat: ${formatVoteringLine(primary)}`);
  }

  let corpus = parts.join('\n');
  if (corpus.length > MAX_SOME_CORPUS_CHARS) {
    corpus = `${corpus.slice(0, MAX_SOME_CORPUS_CHARS)}\n[... avkortet ...]`;
  }

  const suggestedLead = firstCompleteSentencesUpTo(
    innstilling || summary || `${title} — les dokumentene og stem på Folkets Meninger.`,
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