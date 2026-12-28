import { formatInsightPeriodRange } from '@/lib/admin/editorial-insight/period-range';
import { normalizeBlogSlug } from '@/lib/blog/slug';
import type {
  EditorialInsightDraftKind,
  EditorialInsightDraftPrefill,
  EditorialInsightFeedbackRow,
  EditorialInsightSearchRow,
  EditorialInsightTopPageRow,
} from '@/lib/admin/editorial-insight/types';

function slugFromTitle(title: string): string {
  const base = title
    .toLocaleLowerCase('nb-NO')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  const withPrefix = base || 'innsikt-utkast';
  return normalizeBlogSlug(withPrefix);
}

function sourceEvent(kind: EditorialInsightDraftKind, referenceId: string): string {
  return `editorial_insight:${kind}:${referenceId}`;
}

export function buildEditorialInsightDraftPrefill(args: {
  kind: EditorialInsightDraftKind;
  page?: EditorialInsightTopPageRow;
  search?: EditorialInsightSearchRow;
  feedback?: EditorialInsightFeedbackRow;
  periodDays: number;
}): EditorialInsightDraftPrefill {
  const period = formatInsightPeriodRange(args.periodDays);
  switch (args.kind) {
    case 'page': {
      const page = args.page;
      if (!page) throw new Error('Mangler side');
      const title = `Folk lurer på: ${page.label}`;
      const body_md = [
        '## Bakgrunn',
        '',
        `Mange har lest **${page.label}** (${page.path}) i perioden ${period.labelNb}.`,
        '',
        '## Nøkkelspørsmål',
        '',
        '- Hva lurer leserne mest på her?',
        '- Hvilke fakta eller perspektiv mangler i dag?',
        '',
        '## Kildereferanse',
        '',
        `- Side: \`${page.path}\``,
        `- Visninger (aggregert): ${page.views.toLocaleString('nb-NO')}`,
        `- Kilder: ${page.sources.join(', ')}`,
      ].join('\n');
      return {
        kind: 'page',
        title,
        slug: slugFromTitle(title),
        excerpt: `Innsikt fra trafikk på ${page.label}.`,
        body_md,
        source_event: sourceEvent('page', page.id),
        review_note: 'Utkast fra redaksjonsinnsikt (side). Ikke publisert automatisk.',
        suggested_tags: ['innsikt', 'folk-lurer-pa'],
      };
    }
    case 'search': {
      const search = args.search;
      if (!search) throw new Error('Mangler søkeord');
      const title = `Folk søker etter: ${search.keyword}`;
      const body_md = [
        '## Bakgrunn',
        '',
        `Søkeordet **${search.keyword}** dukker ofte opp i perioden ${period.labelNb} (kilde: ${search.source}).`,
        '',
        '## Nøkkelspørsmål',
        '',
        '- Hva prøver folk å finne ut med dette søket?',
        '- Kan vi svare tydeligere i en forklaring eller sak?',
        '',
        '## Kildereferanse',
        '',
        `- Søkeord: \`${search.keyword}\``,
        `- Treff: ${search.hits.toLocaleString('nb-NO')}`,
      ].join('\n');
      return {
        kind: 'search',
        title,
        slug: slugFromTitle(title),
        excerpt: `Innsikt fra populære søk: ${search.keyword}.`,
        body_md,
        source_event: sourceEvent('search', search.id),
        review_note: 'Utkast fra redaksjonsinnsikt (søk). Ikke publisert automatisk.',
        suggested_tags: ['innsikt', 'søk'],
      };
    }
    case 'feedback': {
      const feedback = args.feedback;
      if (!feedback) throw new Error('Mangler tilbakemelding');
      const title = `Spørsmål fra leserne: ${feedback.surveyName}`;
      const body_md = [
        '## Bakgrunn',
        '',
        `Tilbakemelding fra Formbricks-undersøkelsen **${feedback.surveyName}**.`,
        '',
        '> ',
        feedback.excerpt,
        '',
        '## Nøkkelspørsmål',
        '',
        '- Hva er kjernen i spørsmålet?',
        '- Hvilket svar eller innlegg kan vi tilby?',
        '',
        '## Kildereferanse',
        '',
        `- Undersøkelse: ${feedback.surveyName}`,
        `- Respons-id: \`${feedback.id}\``,
        feedback.actionLabel ? `- Handling: ${feedback.actionLabel}` : null,
        feedback.pageUrl ? `- Side: ${feedback.pageUrl}` : null,
      ]
        .filter((line): line is string => line !== null)
        .join('\n');
      return {
        kind: 'feedback',
        title,
        slug: slugFromTitle(`sporsmal-${feedback.surveyName}`),
        excerpt: feedback.excerpt.slice(0, 200),
        body_md,
        source_event: sourceEvent('feedback', feedback.id),
        review_note: 'Utkast fra redaksjonsinnsikt (Formbricks). Ikke publisert automatisk.',
        suggested_tags: ['innsikt', 'tilbakemelding'],
      };
    }
    default: {
      const _exhaustive: never = args.kind;
      throw new Error(`Ukjent kind: ${String(_exhaustive)}`);
    }
  }
}