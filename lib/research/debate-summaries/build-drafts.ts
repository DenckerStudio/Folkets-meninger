import { DEBATE_SUMMARY_SOURCE_LABEL } from '@/lib/research/debate-summaries/constants';
import type { UpsertDebateSummaryBody } from '@/lib/research/debate-summaries/ops-schema';
import { normalizeBlogTitle } from '@/lib/blog/text-limits';
import { isValidBlogSlug, normalizeBlogSlug } from '@/lib/blog/slug';
import type { OpinionPoint } from '@/lib/opinions/types';
import {
  OPINION_BODY_MIN,
  OPINION_POINT_TEXT_MIN,
  OPINION_POINTS_MIN,
  OPINION_TITLE_MIN,
} from '@/lib/opinions/types';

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

export type BuiltDebateSummaryDrafts = {
  blog: {
    title: string;
    excerpt: string;
    body_md: string;
    slug: string;
  };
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

export function buildDebateSummarySearchQuery(
  input: UpsertDebateSummaryBody,
  themeHint?: string | null,
): string {
  const labels = input.standpoints.map((s) => s.label.trim()).filter(Boolean);
  const parts = [themeHint?.trim(), ...labels].filter(Boolean);
  return parts.join(' — ').slice(0, 200);
}

function collectOpinionPoints(
  standpoints: UpsertDebateSummaryBody['standpoints'],
  stance: OpinionPoint['stance'],
): OpinionPoint[] {
  const points: OpinionPoint[] = [];
  for (const standpoint of standpoints) {
    const args =
      stance === 'for' ? standpoint.arguments_for : standpoint.arguments_against;
    for (const arg of args.slice(0, 4)) {
      if (arg.text.trim().length >= OPINION_POINT_TEXT_MIN) {
        points.push({ stance, text: arg.text.trim() });
      }
    }
  }
  while (points.length < OPINION_POINTS_MIN) {
    const filler = `Oppsummert argument (${DEBATE_SUMMARY_SOURCE_LABEL.toLowerCase()})`;
    points.push({ stance, text: filler.padEnd(OPINION_POINT_TEXT_MIN, '.') });
  }
  return points.slice(0, 8);
}

function buildStanceOpinionBody(
  standpoints: UpsertDebateSummaryBody['standpoints'],
  stance: 'for' | 'imot',
): string {
  const heading = stance === 'for' ? 'Argumenter for' : 'Argumenter mot';
  const lines = [DEBATE_SUMMARY_SOURCE_LABEL + '.', '', `## ${heading}`];
  for (const standpoint of standpoints) {
    const args =
      stance === 'for' ? standpoint.arguments_for : standpoint.arguments_against;
    if (args.length === 0) continue;
    lines.push('', `### ${standpoint.label}`);
    for (const arg of args) {
      lines.push(`• ${arg.text}`);
    }
  }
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
  const primary = args.input.standpoints[0];
  const titleBase = primary?.label?.trim() || args.themeHint?.trim() || 'Debatten på nett';
  const title = normalizeBlogTitle(titleBase);

  const sections: string[] = [
    `*${DEBATE_SUMMARY_SOURCE_LABEL}*`,
    '',
    '## Standpunkt i debatten',
  ];

  for (const standpoint of args.input.standpoints) {
    sections.push('', `### ${standpoint.label} (${standpoint.approx_comment_count})`);
    if (standpoint.arguments_for.length > 0) {
      sections.push('', '**Argumenter for:**');
      for (const arg of standpoint.arguments_for) {
        const count = arg.approx_comment_count ? ` (${arg.approx_comment_count})` : '';
        sections.push(`- ${arg.text}${count}`);
      }
    }
    if (standpoint.arguments_against.length > 0) {
      sections.push('', '**Argumenter mot:**');
      for (const arg of standpoint.arguments_against) {
        const count = arg.approx_comment_count ? ` (${arg.approx_comment_count})` : '';
        sections.push(`- ${arg.text}${count}`);
      }
    }
  }

  const body_md = sections.join('\n').trim();
  const excerpt = `${DEBATE_SUMMARY_SOURCE_LABEL}. ${primary?.label ?? title}`.slice(0, 280);

  return {
    blog: {
      title,
      excerpt,
      body_md,
      slug: slugFromDebateTitle(title, args.packageId),
    },
    folketsMeningFor: {
      title: opinionTitleForStance(title, 'for'),
      body: buildStanceOpinionBody(args.input.standpoints, 'for'),
      stance: 'for',
      points: collectOpinionPoints(args.input.standpoints, 'for'),
    },
    folketsMeningImot: {
      title: opinionTitleForStance(title, 'imot'),
      body: buildStanceOpinionBody(args.input.standpoints, 'imot'),
      stance: 'imot',
      points: collectOpinionPoints(args.input.standpoints, 'imot'),
    },
    sakKobling: {
      suggested_saker: args.sakCandidates.slice(0, 3),
    },
  };
}