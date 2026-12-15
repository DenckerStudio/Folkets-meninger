import {
  buildResearchTopicNeutralSummary,
  buildResearchTopicPollSourceUrls,
  buildResearchTopicPublicTitle,
} from '@/lib/admin/research/topic-sak-poll';
import type { ResearchTopicRow } from '@/lib/admin/research/topic-types';
import { DEBATE_SUMMARY_SOURCE_LABEL } from '@/lib/research/debate-summaries/constants';
import type { ParsedDebatePackageMetrics } from '@/lib/research/debate-summaries/standpoint-metrics';
import { STORTINGET_POLL_NEUTRAL_SUMMARY_MAX } from '@/lib/polls/stortinget-poll-admin';
import type { PollSourceUrl } from '@/lib/polls/types';

export function buildPollThresholdDraftText(input: {
  topic: Pick<ResearchTopicRow, 'output'>;
  debate: ParsedDebatePackageMetrics | null;
  issueId: string;
}): { title: string; neutralSummary: string; sourceUrls: PollSourceUrl[] } {
  const title = (buildResearchTopicPublicTitle(input.topic.output) ?? '').slice(0, 130);
  const base = buildResearchTopicNeutralSummary(input.topic.output);

  const chunks: string[] = [];
  if (base.hasContent) {
    chunks.push(base.text);
  }

  if (input.debate && input.debate.standpoints.length > 0) {
    chunks.push(`\n\nArgumenter fra debatt (${DEBATE_SUMMARY_SOURCE_LABEL}):`);
    for (const sp of input.debate.standpoints) {
      chunks.push(` ${sp.label.trim()};`);
    }
  }

  chunks.push(
    '\n\nKildene under inkluderer research, Stortinget og offentlige kilder der det finnes.',
  );

  let neutralSummary = chunks.join('').replace(/\s+/g, ' ').trim();
  if (neutralSummary.length > STORTINGET_POLL_NEUTRAL_SUMMARY_MAX) {
    neutralSummary = `${neutralSummary.slice(0, STORTINGET_POLL_NEUTRAL_SUMMARY_MAX - 1).trimEnd()}…`;
  }

  const sourceUrls = buildResearchTopicPollSourceUrls(input.issueId, input.topic.output);

  return {
    title: title || 'Avstemning om aktuelt tema',
    neutralSummary,
    sourceUrls,
  };
}