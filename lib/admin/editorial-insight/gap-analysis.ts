import type { InsightContentKind } from '@/lib/admin/editorial-insight/path-filter';

export type ContentCoverageSnapshot = {
  blogSlugs: Set<string>;
  blogRecentIssueIds: Set<string>;
  glossarySlugs: Set<string>;
  pollIssueIds: Set<string>;
  blogPublishedAfterMs: number;
};

export type ContentGapResult = {
  hasGap: boolean;
  summary: string;
  reasons: string[];
};

function slugFromPath(path: string, segmentIndex: number): string | null {
  const parts = path.split('/').filter(Boolean);
  const slug = parts[segmentIndex];
  return slug ? decodeURIComponent(slug).toLowerCase() : null;
}

function issueIdFromPath(path: string): string | null {
  const match = /\/(?:sak|saker)\/([^/]+)/i.exec(path);
  return match?.[1]?.trim() ?? null;
}

export function analyzeContentGap(args: {
  path: string;
  kind: InsightContentKind;
  views: number;
  minViews?: number;
  coverage: ContentCoverageSnapshot;
}): ContentGapResult {
  const minViews = args.minViews ?? 8;
  const reasons: string[] = [];
  const path = args.path;
  const { coverage } = args;

  if (args.views < minViews) {
    return {
      hasGap: false,
      summary: 'For lav trafikk til å anbefale nytt innhold nå.',
      reasons: ['trafikk_under_terskel'],
    };
  }

  switch (args.kind) {
    case 'sak': {
      const issueId = issueIdFromPath(path);
      const hasRecentBlog = issueId ? coverage.blogRecentIssueIds.has(issueId) : false;
      if (!hasRecentBlog) {
        reasons.push('mangler_ferskt_blogginnlegg');
      }
      const hasPoll = issueId ? coverage.pollIssueIds.has(issueId) : false;
      if (!hasPoll) {
        reasons.push('mangler_avstemning');
      }
      break;
    }
    case 'begrep': {
      const slug = slugFromPath(path, 1);
      if (slug && !coverage.glossarySlugs.has(slug)) {
        reasons.push('mangler_begrepsoppføring');
      }
      break;
    }
    case 'blogg': {
      const slug = slugFromPath(path, 1);
      if (slug && !coverage.blogSlugs.has(slug)) {
        reasons.push('ny_bloggslug_uavklart');
      }
      break;
    }
    case 'politiker':
    case 'avstemning':
      reasons.push('vurder_redaksjonelt_tema');
      break;
    case 'annet':
      reasons.push('uklassifisert_side');
      break;
    default: {
      const unreachable: never = args.kind;
      return unreachable;
    }
  }

  const hasGap = reasons.some((r) => r !== 'trafikk_under_terskel');
  let summary = 'Dekningen ser ut til å være tilstrekkelig for perioden.';
  if (reasons.includes('mangler_ferskt_blogginnlegg')) {
    summary = 'Høy trafikk på sak — mangler ferskt blogginnlegg (siste 60 dager).';
  } else if (reasons.includes('mangler_begrepsoppføring')) {
    summary = 'Mange oppslag — begrepet finnes ikke i begrepslisten ennå.';
  } else if (reasons.includes('mangler_avstemning')) {
    summary = 'Interesse for saken — ingen aktiv avstemning knyttet til sak.';
  } else if (reasons.includes('vurder_redaksjonelt_tema') && hasGap) {
    summary = 'Høy trafikk — vurder forklarende innhold eller oppfølging.';
  }

  return { hasGap, summary, reasons };
}