import { normalizeBlogExcerpt } from '@/lib/blog/text-limits';
import { normalizeBlogSlug, isValidBlogSlug } from '@/lib/blog/slug';
import type { OpinionPoint } from '@/lib/opinions/types';
import {
  OPINION_BODY_MIN,
  OPINION_POINT_TEXT_MIN,
  OPINION_POINTS_MIN,
  OPINION_TITLE_MIN,
} from '@/lib/opinions/types';
import {
  dedupeDebateArgumentTexts,
  DEBATE_ARGUMENTS_MAX_PER_GROUP,
} from '@/lib/research/debate-summaries/argument-dedupe';
import { DEBATE_SUMMARY_SOURCE_LABEL } from '@/lib/research/debate-summaries/constants';
import type { UpsertDebateSummaryBody } from '@/lib/research/debate-summaries/ops-schema';
import {
  argumentsForStandpointResolution,
  DEBATE_STANCE_HEADINGS,
  DEBATE_STANCE_RENDER_ORDER,
  type DebateStandpointStance,
  resolveStandpointResolution,
} from '@/lib/research/debate-summaries/standpoint-stance';
import {
  resolveDebateDraftLeadExcerpt,
  resolveDebateDraftTopicTitle,
} from '@/lib/research/debate-summaries/topic-title';

export type DebateSummarySakCandidate = {
  issue_id: string;
  title: string;
  score: number;
};

export type BuiltDebateOpinionDraft = {
  title: string;
  body: string;
  stance: 'for' | 'imot';
  points: OpinionPoint[];
};

export type BuiltDebateLegacyFolketsMeningDraft = {
  title: string;
  body_md: string;
  opinion_stance: null;
  opinion_points: OpinionPoint[];
};

export type BuiltDebateSummaryDrafts = {
  blog: {
    title: string;
    excerpt: string;
    body_md: string;
    slug: string;
  };
  /** Ett samlet meningsutkast (eldre draft_kind folkets_mening). */
  folketsMeningLegacy: BuiltDebateLegacyFolketsMeningDraft;
  folketsMeningFor: BuiltDebateOpinionDraft;
  folketsMeningImot: BuiltDebateOpinionDraft;
  sakKobling: {
    suggested_saker: DebateSummarySakCandidate[];
  };
};

function padBodyToMinimum(body: string, minChars: number): string {
  const trimmed = body.trim();
  if (trimmed.length >= minChars) return trimmed;
  const filler =
    ' Dette utkastet er oppsummert fra debatt på nett og må vurderes i admin før publisering.';
  let out = trimmed;
  while (out.length < minChars) {
    out = `${out}${filler}`;
  }
  return out.slice(0, 4000);
}

function slugFromDebateTitle(title: string, packageId: string): string {
  const base = normalizeBlogSlug(
    title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80),
  );
  const suffix = packageId.replace(/-/g, '').slice(0, 8);
  const candidate = `${base || 'debatt'}-${suffix}`.slice(0, 120);
  return isValidBlogSlug(candidate) ? candidate : `debatt-${suffix}`.slice(0, 120);
}

export function buildDebateSummaryIntroSentence(analyzedCommentCount?: number | null): string {
  const tail = 'Under følger et utvalg av hovedargumentene.';
  if (
    typeof analyzedCommentCount === 'number' &&
    Number.isFinite(analyzedCommentCount) &&
    analyzedCommentCount > 0
  ) {
    const count = Math.floor(analyzedCommentCount);
    return `Oppsummert fra debatt på nett, basert på ca. ${count} kommentarer. ${tail}`;
  }
  return `Oppsummert fra debatt på nett. ${tail}`;
}

export function buildDebateSummarySearchQuery(
  input: UpsertDebateSummaryBody,
  themeHint?: string | null,
): string {
  const labels = input.standpoints.map((s) => s.label.trim()).filter(Boolean);
  const parts = [themeHint?.trim(), ...labels].filter(Boolean);
  return parts.join(' — ').slice(0, 200);
}

type GroupedArguments = Record<DebateStandpointStance, string[]>;

function groupStandpointArguments(
  standpoints: UpsertDebateSummaryBody['standpoints'],
): GroupedArguments {
  const raw: Record<DebateStandpointStance, string[]> = {
    for: [],
    against: [],
    nuanced: [],
  };

  for (const standpoint of standpoints) {
    const resolution = resolveStandpointResolution(standpoint);
    if (resolution === 'split') {
      for (const arg of standpoint.arguments_for) {
        raw.for.push(arg.text);
      }
      for (const arg of standpoint.arguments_against) {
        raw.against.push(arg.text);
      }
      continue;
    }

    for (const arg of argumentsForStandpointResolution(standpoint, resolution)) {
      raw[resolution].push(arg.text);
    }
  }

  return {
    for: dedupeDebateArgumentTexts(raw.for, DEBATE_ARGUMENTS_MAX_PER_GROUP),
    against: dedupeDebateArgumentTexts(raw.against, DEBATE_ARGUMENTS_MAX_PER_GROUP),
    nuanced: dedupeDebateArgumentTexts(raw.nuanced, DEBATE_ARGUMENTS_MAX_PER_GROUP),
  };
}

function markdownBullets(args: string[]): string[] {
  return args.map((text) => `- ${text}`);
}

function buildSharedIntroBlock(analyzedCommentCount?: number | null): string[] {
  return [buildDebateSummaryIntroSentence(analyzedCommentCount), ''];
}

function buildStanceSections(grouped: GroupedArguments): string[] {
  const lines: string[] = [];
  for (const stance of DEBATE_STANCE_RENDER_ORDER) {
    const bullets = grouped[stance];
    if (bullets.length === 0) continue;
    lines.push(`### ${DEBATE_STANCE_HEADINGS[stance]}`, '', ...markdownBullets(bullets), '');
  }
  return lines;
}

function collectOpinionPointsForStance(
  grouped: GroupedArguments,
  stance: OpinionPoint['stance'],
): OpinionPoint[] {
  const source = stance === 'for' ? grouped.for : grouped.against;
  const points: OpinionPoint[] = source
    .filter((text) => text.trim().length >= OPINION_POINT_TEXT_MIN)
    .map((text) => ({ stance, text: text.trim() }));

  while (points.length < OPINION_POINTS_MIN) {
    const filler = `Oppsummert argument (${DEBATE_SUMMARY_SOURCE_LABEL.toLowerCase()})`;
    points.push({ stance, text: filler.padEnd(OPINION_POINT_TEXT_MIN, '.') });
  }
  return points.slice(0, DEBATE_ARGUMENTS_MAX_PER_GROUP);
}

function buildSingleStanceOpinionBody(args: {
  analyzedCommentCount?: number | null;
  grouped: GroupedArguments;
  stance: DebateStandpointStance;
}): string {
  const heading = DEBATE_STANCE_HEADINGS[args.stance];
  const bullets = args.grouped[args.stance];
  const lines = [
    ...buildSharedIntroBlock(args.analyzedCommentCount),
    `## ${heading}`,
    '',
    ...markdownBullets(bullets),
  ];
  return padBodyToMinimum(lines.join('\n'), OPINION_BODY_MIN);
}

function opinionTitleForStance(baseTitle: string, stance: 'for' | 'imot'): string {
  const suffix = stance === 'for' ? '— for' : '— mot';
  const candidate = `${baseTitle} ${suffix}`.trim();
  return candidate.length >= OPINION_TITLE_MIN
    ? candidate.slice(0, 200)
    : `${baseTitle}: debatt ${stance}`.slice(0, 200);
}

export function buildDebateSummaryDrafts(args: {
  input: UpsertDebateSummaryBody;
  packageId: string;
  themeHint?: string | null;
  sakCandidates: DebateSummarySakCandidate[];
}): BuiltDebateSummaryDrafts {
  const topicTitle = resolveDebateDraftTopicTitle({
    themeHint: args.themeHint,
    aiTitle: args.input.title,
  });
  const lead = resolveDebateDraftLeadExcerpt(topicTitle);
  const grouped = groupStandpointArguments(args.input.standpoints);
  const introBlock = buildSharedIntroBlock(args.input.analyzed_comment_count);

  const blogLines = [...introBlock, ...buildStanceSections(grouped)];
  const body_md = blogLines.join('\n').trim();
  const excerpt = normalizeBlogExcerpt(lead);

  const legacyBodyMd = padBodyToMinimum(body_md, OPINION_BODY_MIN);

  return {
    blog: {
      title: topicTitle,
      excerpt,
      body_md,
      slug: slugFromDebateTitle(topicTitle, args.packageId),
    },
    folketsMeningLegacy: {
      title: topicTitle,
      body_md: legacyBodyMd,
      opinion_stance: null,
      opinion_points: [
        ...collectOpinionPointsForStance(grouped, 'for'),
        ...collectOpinionPointsForStance(grouped, 'imot'),
      ],
    },
    folketsMeningFor: {
      title: opinionTitleForStance(topicTitle, 'for'),
      body: buildSingleStanceOpinionBody({
        analyzedCommentCount: args.input.analyzed_comment_count,
        grouped,
        stance: 'for',
      }),
      stance: 'for',
      points: collectOpinionPointsForStance(grouped, 'for'),
    },
    folketsMeningImot: {
      title: opinionTitleForStance(topicTitle, 'imot'),
      body: buildSingleStanceOpinionBody({
        analyzedCommentCount: args.input.analyzed_comment_count,
        grouped,
        stance: 'against',
      }),
      stance: 'imot',
      points: collectOpinionPointsForStance(grouped, 'imot'),
    },
    sakKobling: {
      suggested_saker: args.sakCandidates.slice(0, 3),
    },
  };
}