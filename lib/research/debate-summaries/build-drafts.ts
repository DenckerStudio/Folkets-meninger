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

export type BuiltDebateSummaryDrafts = {
  blog: {
    title: string;
    excerpt: string;
    body_md: string;
    slug: string;
  };
  folketsMening: {
    title: string;
    body: string;
    stance: 'blank';
    points: OpinionPoint[];
  };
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
    `*Kilde: ${DEBATE_SUMMARY_SOURCE_LABEL}*`,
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

  const opinionPoints: OpinionPoint[] = [];
  for (const standpoint of args.input.standpoints) {
    for (const arg of standpoint.arguments_for.slice(0, 2)) {
      if (arg.text.trim().length >= OPINION_POINT_TEXT_MIN) {
        opinionPoints.push({ stance: 'for', text: arg.text.trim() });
      }
    }
    for (const arg of standpoint.arguments_against.slice(0, 2)) {
      if (arg.text.trim().length >= OPINION_POINT_TEXT_MIN) {
        opinionPoints.push({ stance: 'imot', text: arg.text.trim() });
      }
    }
  }

  while (opinionPoints.length < OPINION_POINTS_MIN) {
    const stance: OpinionPoint['stance'] = opinionPoints.length % 2 === 0 ? 'for' : 'imot';
    const filler = `Oppsummert argument (${DEBATE_SUMMARY_SOURCE_LABEL.toLowerCase()})`;
    opinionPoints.push({ stance, text: filler.padEnd(OPINION_POINT_TEXT_MIN, '.') });
  }

  const opinionBody = padBodyToMinimum(
    [
      DEBATE_SUMMARY_SOURCE_LABEL + '.',
      '',
      args.input.standpoints
        .map((standpoint) => {
          const forLines = standpoint.arguments_for.map((a) => `• ${a.text}`).join('\n');
          const againstLines = standpoint.arguments_against.map((a) => `• ${a.text}`).join('\n');
          return [
            standpoint.label + ` (${standpoint.approx_comment_count}):`,
            forLines ? `For:\n${forLines}` : '',
            againstLines ? `Mot:\n${againstLines}` : '',
          ]
            .filter(Boolean)
            .join('\n');
        })
        .join('\n\n'),
    ].join('\n'),
    OPINION_BODY_MIN,
  );

  const opinionTitle =
    title.length >= OPINION_TITLE_MIN
      ? title.slice(0, 200)
      : `${title}: oppsummert debatt`.slice(0, 200);

  return {
    blog: {
      title,
      excerpt,
      body_md,
      slug: slugFromDebateTitle(title, args.packageId),
    },
    folketsMening: {
      title: opinionTitle,
      body: opinionBody,
      stance: 'blank',
      points: opinionPoints.slice(0, 8),
    },
    sakKobling: {
      suggested_saker: args.sakCandidates.slice(0, 3),
    },
  };
}