import {
  CHANGELOG_BODY_MAX,
  CHANGELOG_BODY_MIN,
} from '@/lib/appens-fremtid/constants';
import type { RoadmapStatus } from '@/lib/appens-fremtid/constants';

const LOKAL_AI_PREFIX = '[lokal-ai]';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const ROADMAP_LINE = /^roadmap:\s*(.+)$/i;
const CHANGELOG_LINE = /^changelog:\s*(.+)$/i;

const ROADMAP_STATUS_ALIASES: Record<string, RoadmapStatus> = {
  ferdig: 'done',
  done: 'done',
  pagar: 'in_progress',
  'pågår': 'in_progress',
  in_progress: 'in_progress',
  planlagt: 'planned',
  planned: 'planned',
};

export type ParsedRoadmapItem = {
  slug: string;
  status: RoadmapStatus;
};

export type ParsedPrAppFutureFields = {
  roadmap: { kind: 'none' } | { kind: 'slugs'; items: ParsedRoadmapItem[] };
  changelog: { kind: 'skip' } | { kind: 'text'; body: string };
  assumedFromTitle: boolean;
};

export type PrFieldIssue = {
  field: 'roadmap' | 'changelog';
  message: string;
};

export function prTitleImpliesSkipAppFuture(title: string | null | undefined): boolean {
  const trimmed = (title ?? '').trimStart();
  return trimmed.toLowerCase().startsWith(LOKAL_AI_PREFIX);
}

function parseRoadmapValue(raw: string): { items: ParsedRoadmapItem[] } | { none: true } | { error: string } {
  const value = raw.trim();
  if (!value) {
    return { error: 'Roadmap-linjen er tom. Bruk «ingen» eller én eller flere slug-er.' };
  }
  if (/^ingen$/i.test(value)) {
    return { none: true };
  }

  const items: ParsedRoadmapItem[] = [];
  const parts = value.split(',').map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) {
    return { error: 'Roadmap-linjen mangler gyldige slug-er.' };
  }

  for (const part of parts) {
    const arrowMatch = /^(.+?)\s*->\s*(.+)$/.exec(part);
    const slugRaw = arrowMatch ? arrowMatch[1].trim() : part;
    const statusRaw = arrowMatch ? arrowMatch[2].trim().toLowerCase() : 'ferdig';
    const slug = slugRaw.toLowerCase();
    if (!SLUG_PATTERN.test(slug)) {
      return {
        error: `Ugyldig roadmap-slug «${slugRaw}». Kun små bokstaver, tall og bindestrek.`,
      };
    }
    const status = ROADMAP_STATUS_ALIASES[statusRaw];
    if (!status) {
      return {
        error: `Ugyldig roadmap-status «${statusRaw}» for «${slug}». Bruk ferdig, pagar eller planlagt.`,
      };
    }
    if (items.some((row) => row.slug === slug)) {
      return { error: `Slug «${slug}» er listet flere ganger på Roadmap-linjen.` };
    }
    items.push({ slug, status });
  }

  return { items };
}

function parseChangelogValue(raw: string): { kind: 'skip' } | { kind: 'text'; body: string } | { error: string } {
  const value = raw.trim();
  if (!value) {
    return { error: 'Changelog-linjen er tom. Bruk «skip» eller brukervendt tekst.' };
  }
  if (/^skip$/i.test(value)) {
    return { kind: 'skip' };
  }
  const len = value.length;
  if (len < CHANGELOG_BODY_MIN || len > CHANGELOG_BODY_MAX) {
    return {
      error: `Changelog-teksten må være mellom ${CHANGELOG_BODY_MIN} og ${CHANGELOG_BODY_MAX} tegn (nå ${len}).`,
    };
  }
  if (/\bAI\b/i.test(value)) {
    return { error: 'Changelog-teksten skal ikke inneholde «AI».' };
  }
  return { kind: 'text', body: value };
}

function extractLabeledLines(body: string): { roadmap?: string; changelog?: string } {
  const out: { roadmap?: string; changelog?: string } = {};
  for (const line of body.split(/\r?\n/)) {
    const trimmed = line.trim();
    const roadmap = ROADMAP_LINE.exec(trimmed);
    if (roadmap) {
      out.roadmap = roadmap[1];
      continue;
    }
    const changelog = CHANGELOG_LINE.exec(trimmed);
    if (changelog) {
      out.changelog = changelog[1];
    }
  }
  return out;
}

export function parsePrAppFutureFields(
  prTitle: string | null | undefined,
  prBody: string | null | undefined,
): ParsedPrAppFutureFields {
  if (prTitleImpliesSkipAppFuture(prTitle)) {
    return {
      roadmap: { kind: 'none' },
      changelog: { kind: 'skip' },
      assumedFromTitle: true,
    };
  }

  const labeled = extractLabeledLines(prBody ?? '');
  const roadmapRaw = labeled.roadmap ?? '';
  const changelogRaw = labeled.changelog ?? '';

  const roadmapParsed = parseRoadmapValue(roadmapRaw);
  const changelogParsed = parseChangelogValue(changelogRaw);

  let roadmap: ParsedPrAppFutureFields['roadmap'] = { kind: 'none' };
  if ('items' in roadmapParsed && roadmapParsed.items) {
    roadmap = { kind: 'slugs', items: roadmapParsed.items };
  }

  let changelog: ParsedPrAppFutureFields['changelog'] = { kind: 'skip' };
  if ('kind' in changelogParsed && changelogParsed.kind === 'text') {
    changelog = changelogParsed;
  } else if ('kind' in changelogParsed && changelogParsed.kind === 'skip') {
    changelog = { kind: 'skip' };
  }

  return {
    roadmap,
    changelog,
    assumedFromTitle: false,
  };
}

export function validatePrAppFutureFields(
  prTitle: string | null | undefined,
  prBody: string | null | undefined,
): PrFieldIssue[] {
  const issues: PrFieldIssue[] = [];

  if (prTitleImpliesSkipAppFuture(prTitle)) {
    return issues;
  }

  const labeled = extractLabeledLines(prBody ?? '');

  if (labeled.roadmap === undefined) {
    issues.push({
      field: 'roadmap',
      message: 'Mangler linjen «Roadmap: …». Bruk «ingen» eller slug-er (se PR-mal).',
    });
  } else {
    const parsed = parseRoadmapValue(labeled.roadmap);
    if ('error' in parsed && parsed.error) {
      issues.push({ field: 'roadmap', message: parsed.error });
    }
  }

  if (labeled.changelog === undefined) {
    issues.push({
      field: 'changelog',
      message: 'Mangler linjen «Changelog: …». Bruk «skip» eller brukervendt tekst (se PR-mal).',
    });
  } else {
    const parsed = parseChangelogValue(labeled.changelog);
    if ('error' in parsed && parsed.error) {
      issues.push({ field: 'changelog', message: parsed.error });
    }
  }

  return issues;
}