import 'server-only';

import {
  buildResearchTopicNeutralSummary,
  buildResearchTopicPollSourceUrls,
  buildResearchTopicPublicTitle,
} from '@/lib/admin/research/topic-sak-poll';
import type { ResearchTopicRow } from '@/lib/admin/research/topic-types';
import { STORTINGET_POLL_NEUTRAL_SUMMARY_MAX } from '@/lib/polls/stortinget-poll-admin';
import type { PollSourceUrl } from '@/lib/polls/types';
import { loadSakArgumentsBundle } from '@/lib/sak/arguments/load-sak-arguments';
import type { SakArgumentItem } from '@/lib/sak/arguments/types';
import { getServiceSupabase } from '@/lib/supabase';

export type PollDraftArgumentSide = {
  lines: string[];
  missingMessage: string | null;
  sourceLabels: string[];
};

export type PollThresholdDraftTextBuild = {
  title: string;
  neutralSummary: string;
  sourceUrls: PollSourceUrl[];
  forSide: PollDraftArgumentSide;
  againstSide: PollDraftArgumentSide;
  factSources: Array<{ label: string; url?: string | null }>;
};

const MAX_LINES_PER_SIDE = 5;

function formatArgumentLines(items: SakArgumentItem[]): { lines: string[]; labels: string[] } {
  const lines: string[] = [];
  const labels = new Set<string>();
  for (const item of items.slice(0, MAX_LINES_PER_SIDE)) {
    const text = item.text.trim();
    if (!text) continue;
    lines.push(text);
    if (item.source.label) labels.add(item.source.label);
  }
  return { lines, labels: [...labels] };
}

type DebateStandpointRaw = {
  label?: string;
  arguments_for?: Array<{ text?: string }>;
  arguments_against?: Array<{ text?: string }>;
};

function debateArgumentLinesFromRaw(
  standpoints: DebateStandpointRaw[] | null | undefined,
  side: 'for' | 'against',
): string[] {
  const lines: string[] = [];
  for (const sp of standpoints ?? []) {
    const label = typeof sp.label === 'string' ? sp.label.trim() : '';
    const args = side === 'for' ? sp.arguments_for : sp.arguments_against;
    if (!Array.isArray(args)) continue;
    for (const arg of args.slice(0, 2)) {
      const text = typeof arg.text === 'string' ? arg.text.trim() : '';
      if (!text) continue;
      lines.push(label ? `${label}: ${text}` : text);
    }
  }
  return lines.slice(0, MAX_LINES_PER_SIDE);
}

async function loadDebateStandpointsRaw(
  researchTopicId: string,
): Promise<DebateStandpointRaw[] | null> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const service = getServiceSupabase();
  const { data } = await service
    .from('debate_summary_packages')
    .select('standpoints')
    .eq('research_topic_id', researchTopicId)
    .order('period_end', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data || !Array.isArray(data.standpoints)) return null;
  return data.standpoints as DebateStandpointRaw[];
}

function sideBlock(heading: string, side: PollDraftArgumentSide): string[] {
  const out = [heading];
  if (side.lines.length === 0) {
    out.push(side.missingMessage ?? 'Ingen argumenter funnet for denne siden i tilgjengelige kilder.');
  } else {
    for (const line of side.lines) {
      out.push(`• ${line}`);
    }
  }
  return out;
}

export async function buildPollThresholdOneClickDraftText(input: {
  topic: ResearchTopicRow;
  issueId: string;
}): Promise<PollThresholdDraftTextBuild> {
  const title = (buildResearchTopicPublicTitle(input.topic.output) ?? '').slice(0, 130);
  const base = buildResearchTopicNeutralSummary(input.topic.output);

  const debateStandpoints = await loadDebateStandpointsRaw(input.topic.id).catch(() => null);

  const sakArgs = await loadSakArgumentsBundle(input.issueId).catch(() => ({
    for: [],
    mot: [],
    emptyMessage: null,
  }));

  const forFromMap = formatArgumentLines(sakArgs.for);
  const againstFromMap = formatArgumentLines(sakArgs.mot);
  const forFromDebate = debateArgumentLinesFromRaw(debateStandpoints, 'for');
  const againstFromDebate = debateArgumentLinesFromRaw(debateStandpoints, 'against');

  const forLines = [...new Set([...forFromDebate, ...forFromMap.lines])].slice(0, MAX_LINES_PER_SIDE);
  const againstLines = [...new Set([...againstFromDebate, ...againstFromMap.lines])].slice(
    0,
    MAX_LINES_PER_SIDE,
  );

  const forSide: PollDraftArgumentSide = {
    lines: forLines,
    missingMessage:
      forLines.length === 0
        ? 'Mangler dokumenterte argumenter for fra research, debattoppsummering og Stortinget (høringer, voteringer og komitémerknader).'
        : null,
    sourceLabels: [
      ...(forFromDebate.length > 0 ? ['Debattoppsummering'] : []),
      ...forFromMap.labels,
    ],
  };

  const againstSide: PollDraftArgumentSide = {
    lines: againstLines,
    missingMessage:
      againstLines.length === 0
        ? 'Mangler dokumenterte argumenter mot fra research, debattoppsummering og Stortinget (høringer, voteringer og komitémerknader).'
        : null,
    sourceLabels: [
      ...(againstFromDebate.length > 0 ? ['Debattoppsummering'] : []),
      ...againstFromMap.labels,
    ],
  };

  const chunks: string[] = [];
  if (base.hasContent) {
    chunks.push(base.text.trim());
  }

  chunks.push('', ...sideBlock('Argumenter for:', forSide), '', ...sideBlock('Argumenter mot:', againstSide));

  chunks.push(
    '',
    'Utkastet er kun til redaksjonell godkjenning. Ingen avstemning er publisert automatisk.',
  );

  let neutralSummary = chunks.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (neutralSummary.length > STORTINGET_POLL_NEUTRAL_SUMMARY_MAX) {
    neutralSummary = `${neutralSummary.slice(0, STORTINGET_POLL_NEUTRAL_SUMMARY_MAX - 1).trimEnd()}…`;
  }

  const sourceUrls = buildResearchTopicPollSourceUrls(input.issueId, input.topic.output);

  const factSources: Array<{ label: string; url?: string | null }> = [
    { label: 'Research-tema', url: null },
    ...sourceUrls.map((s) => ({ label: s.label ?? 'Kilde', url: s.url })),
  ];

  return {
    title: title || 'Avstemning om aktuelt tema',
    neutralSummary,
    sourceUrls,
    forSide,
    againstSide,
    factSources,
  };
}