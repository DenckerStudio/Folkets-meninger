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
  lineSources: Array<{ text: string; label: string; href?: string | null }>;
};

export type PollThresholdDraftTextBuild = {
  title: string;
  neutralSummary: string;
  ingressOnly: string;
  sourceUrls: PollSourceUrl[];
  forSide: PollDraftArgumentSide;
  againstSide: PollDraftArgumentSide;
  factSources: Array<{ label: string; url?: string | null }>;
};

const ARG_FOR_HEADING = 'Argumenter for:';
const ARG_AGAINST_HEADING = 'Argumenter mot:';
const MAX_MAP_LINES_PER_SIDE = 4;
const MAX_DEBATE_LINES_PER_SIDE = 2;
const INTRO_BUDGET_CHARS = 900;

function formatMapLines(items: SakArgumentItem[], maxLines: number): PollDraftArgumentSide {
  const lines: string[] = [];
  const labels = new Set<string>();
  const lineSources: PollDraftArgumentSide['lineSources'] = [];
  for (const item of items.slice(0, maxLines)) {
    const text = item.text.trim();
    if (!text) continue;
    lines.push(text);
    if (item.source.label) labels.add(item.source.label);
    lineSources.push({
      text,
      label: item.source.label,
      href: item.source.href ?? null,
    });
  }
  return {
    lines,
    missingMessage: null,
    sourceLabels: [...labels],
    lineSources,
  };
}

type DebateStandpointRaw = {
  label?: string;
  arguments_for?: Array<{ text?: string }>;
  arguments_against?: Array<{ text?: string }>;
};

function debateLinesFromRaw(
  standpoints: DebateStandpointRaw[] | null | undefined,
  side: 'for' | 'against',
): PollDraftArgumentSide {
  const lines: string[] = [];
  const lineSources: PollDraftArgumentSide['lineSources'] = [];
  for (const sp of standpoints ?? []) {
    const args = side === 'for' ? sp.arguments_for : sp.arguments_against;
    if (!Array.isArray(args)) continue;
    for (const arg of args.slice(0, 1)) {
      const text = typeof arg.text === 'string' ? arg.text.trim() : '';
      if (!text) continue;
      const line = `Oppsummert fra debatt på nett: ${text}`;
      lines.push(line);
      lineSources.push({ text: line, label: 'Oppsummert fra debatt på nett', href: null });
      if (lines.length >= MAX_DEBATE_LINES_PER_SIDE) break;
    }
    if (lines.length >= MAX_DEBATE_LINES_PER_SIDE) break;
  }
  return {
    lines,
    missingMessage: null,
    sourceLabels: lines.length > 0 ? ['Oppsummert fra debatt på nett'] : [],
    lineSources,
  };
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

function sideBlock(heading: string, side: PollDraftArgumentSide): string {
  const parts = [heading];
  if (side.lines.length === 0) {
    parts.push(
      side.missingMessage ??
        'Ingen argumenter funnet for denne siden i tilgjengelige kilder.',
    );
  } else {
    for (const line of side.lines) {
      parts.push(`• ${line}`);
    }
  }
  return parts.join('\n');
}

function trimToMax(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

function mergeSides(
  mapSide: PollDraftArgumentSide,
  debateSide: PollDraftArgumentSide,
  missingMessage: string,
): PollDraftArgumentSide {
  const seen = new Set<string>();
  const lines: string[] = [];
  const lineSources: PollDraftArgumentSide['lineSources'] = [];
  const pushUnique = (line: string, source: PollDraftArgumentSide['lineSources'][number]) => {
    const key = line.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    lines.push(line);
    lineSources.push(source);
  };
  for (const src of mapSide.lineSources) pushUnique(src.text, src);
  for (const src of debateSide.lineSources) pushUnique(src.text, src);

  const limitedLines = lines.slice(0, MAX_MAP_LINES_PER_SIDE + MAX_DEBATE_LINES_PER_SIDE);
  return {
    lines: limitedLines,
    missingMessage: limitedLines.length === 0 ? missingMessage : null,
    sourceLabels: [...new Set([...mapSide.sourceLabels, ...debateSide.sourceLabels])],
    lineSources: lineSources.filter((s) => limitedLines.includes(s.text)),
  };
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

  const forSide = mergeSides(
    formatMapLines(sakArgs.for, MAX_MAP_LINES_PER_SIDE),
    debateLinesFromRaw(debateStandpoints, 'for'),
    'Mangler dokumenterte argumenter for fra research, debattoppsummering og Stortinget (høringer, voteringer og komitémerknader).',
  );
  const againstSide = mergeSides(
    formatMapLines(sakArgs.mot, MAX_MAP_LINES_PER_SIDE),
    debateLinesFromRaw(debateStandpoints, 'against'),
    'Mangler dokumenterte argumenter mot fra research, debattoppsummering og Stortinget (høringer, voteringer og komitémerknader).',
  );

  const forBlock = sideBlock(ARG_FOR_HEADING, forSide);
  const againstBlock = sideBlock(ARG_AGAINST_HEADING, againstSide);
  const argsBlocks = `${forBlock}\n\n${againstBlock}`;

  let ingressOnly = base.hasContent ? base.text.trim() : '';
  const reservedForArgs = argsBlocks.length + 4;
  const introMax = Math.max(
    120,
    Math.min(INTRO_BUDGET_CHARS, STORTINGET_POLL_NEUTRAL_SUMMARY_MAX - reservedForArgs),
  );
  ingressOnly = trimToMax(ingressOnly, introMax);

  let neutralSummary = [ingressOnly, '', forBlock, '', againstBlock]
    .filter((chunk, index) => chunk.length > 0 || index === 0)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (neutralSummary.length > STORTINGET_POLL_NEUTRAL_SUMMARY_MAX) {
    const overflow = neutralSummary.length - STORTINGET_POLL_NEUTRAL_SUMMARY_MAX;
    ingressOnly = trimToMax(ingressOnly, Math.max(80, ingressOnly.length - overflow));
    neutralSummary = [ingressOnly, '', forBlock, '', againstBlock].join('\n').trim();
    neutralSummary = trimToMax(neutralSummary, STORTINGET_POLL_NEUTRAL_SUMMARY_MAX);
  }

  const sourceUrls = buildResearchTopicPollSourceUrls(input.issueId, input.topic.output);

  const factSources: Array<{ label: string; url?: string | null }> = [
    { label: 'Research-tema', url: null },
    ...sourceUrls.map((s) => ({ label: s.label ?? 'Kilde', url: s.url })),
    ...forSide.lineSources.map((s) => ({ label: `For: ${s.label}`, url: s.href ?? null })),
    ...againstSide.lineSources.map((s) => ({ label: `Mot: ${s.label}`, url: s.href ?? null })),
  ];

  return {
    title: title || 'Avstemning om aktuelt tema',
    neutralSummary,
    ingressOnly,
    sourceUrls,
    forSide,
    againstSide,
    factSources,
  };
}

export const POLL_DRAFT_ARGUMENT_FOR_MARKER = `\n\n${ARG_FOR_HEADING}`;