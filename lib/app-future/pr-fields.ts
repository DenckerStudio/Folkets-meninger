import {
  CHANGELOG_BODY_MAX,
  CHANGELOG_BODY_MIN,
  CHANGELOG_TITLE_MAX,
  CHANGELOG_TITLE_MIN,
} from '@/lib/appens-fremtid/constants';
import type { RoadmapStatus } from '@/lib/appens-fremtid/constants';

const LOKAL_AI_BRACKET_PREFIX = '[lokal-ai]';
const LOKAL_AI_COLON_PREFIX = 'lokal-ai:';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const ROADMAP_LINE = /^roadmap:\s*(.+)$/i;
const CHANGELOG_LINE = /^changelog:\s*(.+)$/i;
const CHANGELOG_TITLE_LINE = /^changelog-tittel:\s*(.+)$/i;

const CONVENTIONAL_TITLE_PREFIX =
  /^(feat|fix|docs|chore|ci|test|refactor|perf|style|build|revert)(\([^)]*\))?!?:\s*/i;

const INTERNAL_ONLY_PREFIXES = [
  'docs/',
  'supabase/migrations/',
  'supabase/tests/',
  'e2e/',
  'workflows/',
  'evals/',
  'scripts/',
  '.github/',
  'apps/admin/app/dashboard/admin/',
  'apps/admin/app/api/admin/',
] as const;

const INTERNAL_FILE_GLOBS = [
  /(^|\/)__tests__\//,
  /\.test\.[cm]?[jt]sx?$/,
  /\.spec\.[cm]?[jt]sx?$/,
] as const;

const CHANGELOG_SKIP_TITLE_PREFIXES = ['docs:', 'chore:', 'ci:', 'test:'] as const;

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
  changelog: { kind: 'skip' } | { kind: 'text'; body: string; title: string };
  changelogTitleExplicit: boolean;
  assumedFromTitle: boolean;
};

export type PrFieldIssue = {
  field: 'roadmap' | 'changelog';
  message: string;
};

export type ShouldSkipChangelogInput = {
  title?: string | null;
  branch?: string | null;
  files?: string[] | null;
  changelogField?: string | null;
};

function normalizePath(file: string): string {
  return file.replace(/\\/g, '/').replace(/^\.\//, '');
}

export function isInternalOnlyPrFile(file: string): boolean {
  const path = normalizePath(file);
  if (INTERNAL_ONLY_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return true;
  }
  return INTERNAL_FILE_GLOBS.some((pattern) => pattern.test(path));
}

export function shouldSkipChangelog(input: ShouldSkipChangelogInput): boolean {
  const changelogRaw = (input.changelogField ?? '').trim();
  if (/^skip$/i.test(changelogRaw)) {
    return true;
  }

  const title = (input.title ?? '').trim();
  const titleLower = title.toLowerCase();

  if (titleLower.startsWith(LOKAL_AI_COLON_PREFIX) || titleLower.startsWith(LOKAL_AI_BRACKET_PREFIX)) {
    return true;
  }

  if (CHANGELOG_SKIP_TITLE_PREFIXES.some((prefix) => titleLower.startsWith(prefix))) {
    return true;
  }

  const branch = (input.branch ?? '').trim().toLowerCase();
  if (branch.startsWith('lokal-ai/')) {
    return true;
  }

  const files = (input.files ?? []).map(normalizePath).filter(Boolean);
  if (files.length > 0 && files.every(isInternalOnlyPrFile)) {
    return true;
  }

  return false;
}

/** @deprecated Bruk shouldSkipChangelog der branch/filer er kjent. */
export function prTitleImpliesSkipAppFuture(title: string | null | undefined): boolean {
  return shouldSkipChangelog({ title });
}

export function stripConventionalPrTitlePrefix(title: string): string {
  const trimmed = title.trim();
  const stripped = trimmed.replace(CONVENTIONAL_TITLE_PREFIX, '').trim();
  return stripped || trimmed;
}

export function firstSentenceForChangelogTitle(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const match = /^(.+?[.!?])(?:\s|$)/u.exec(trimmed);
  const sentence = (match ? match[1] : trimmed.split('\n')[0] ?? trimmed).trim();
  if (sentence.length < CHANGELOG_TITLE_MIN) return null;
  if (sentence.length > CHANGELOG_TITLE_MAX) {
    return sentence.slice(0, CHANGELOG_TITLE_MAX).trim();
  }
  return sentence;
}

export function deriveChangelogTitle(input: {
  explicitTitle?: string | null;
  changelogBody?: string | null;
  prTitle?: string | null;
}): string | null {
  const explicit = (input.explicitTitle ?? '').trim();
  if (explicit) {
    if (explicit.length < CHANGELOG_TITLE_MIN || explicit.length > CHANGELOG_TITLE_MAX) {
      return null;
    }
    return explicit;
  }

  const fromBody = firstSentenceForChangelogTitle(input.changelogBody ?? '');
  if (fromBody) return fromBody;

  const fromPr = stripConventionalPrTitlePrefix(input.prTitle ?? '');
  if (fromPr.length >= CHANGELOG_TITLE_MIN && fromPr.length <= CHANGELOG_TITLE_MAX) {
    return fromPr;
  }
  if (fromPr.length > CHANGELOG_TITLE_MAX) {
    return fromPr.slice(0, CHANGELOG_TITLE_MAX).trim();
  }
  return null;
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

function extractLabeledLines(body: string): {
  roadmap?: string;
  changelog?: string;
  changelogTitle?: string;
} {
  const out: { roadmap?: string; changelog?: string; changelogTitle?: string } = {};
  for (const line of body.split(/\r?\n/)) {
    const trimmed = line.trim();
    const roadmap = ROADMAP_LINE.exec(trimmed);
    if (roadmap) {
      out.roadmap = roadmap[1];
      continue;
    }
    const changelogTitle = CHANGELOG_TITLE_LINE.exec(trimmed);
    if (changelogTitle) {
      out.changelogTitle = changelogTitle[1];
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
  options?: { branch?: string | null; files?: string[] | null },
): ParsedPrAppFutureFields {
  const labeled = extractLabeledLines(prBody ?? '');
  const skipChangelog = shouldSkipChangelog({
    title: prTitle,
    branch: options?.branch,
    files: options?.files,
    changelogField: labeled.changelog,
  });

  if (skipChangelog) {
    return {
      roadmap: { kind: 'none' },
      changelog: { kind: 'skip' },
      changelogTitleExplicit: false,
      assumedFromTitle: true,
    };
  }

  const roadmapRaw = labeled.roadmap ?? '';
  const changelogRaw = labeled.changelog ?? '';
  const roadmapParsed = parseRoadmapValue(roadmapRaw);
  const changelogParsed = parseChangelogValue(changelogRaw);

  let roadmap: ParsedPrAppFutureFields['roadmap'] = { kind: 'none' };
  if ('items' in roadmapParsed && roadmapParsed.items) {
    roadmap = { kind: 'slugs', items: roadmapParsed.items };
  }

  let changelog: ParsedPrAppFutureFields['changelog'] = { kind: 'skip' };
  let changelogTitleExplicit = false;
  if ('kind' in changelogParsed && changelogParsed.kind === 'text') {
    const title =
      deriveChangelogTitle({
        explicitTitle: labeled.changelogTitle,
        changelogBody: changelogParsed.body,
        prTitle,
      }) ?? '';
    changelogTitleExplicit = Boolean(labeled.changelogTitle?.trim());
    changelog = { kind: 'text', body: changelogParsed.body, title };
  } else if ('kind' in changelogParsed && changelogParsed.kind === 'skip') {
    changelog = { kind: 'skip' };
  }

  return {
    roadmap,
    changelog,
    changelogTitleExplicit,
    assumedFromTitle: false,
  };
}

export function validatePrAppFutureFields(
  prTitle: string | null | undefined,
  prBody: string | null | undefined,
  options?: { branch?: string | null; files?: string[] | null },
): PrFieldIssue[] {
  const labeled = extractLabeledLines(prBody ?? '');

  if (
    shouldSkipChangelog({
      title: prTitle,
      branch: options?.branch,
      files: options?.files,
      changelogField: labeled.changelog,
    })
  ) {
    return [];
  }

  const issues: PrFieldIssue[] = [];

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
    } else if ('kind' in parsed && parsed.kind === 'text') {
      const explicit = labeled.changelogTitle?.trim();
      if (explicit) {
        if (explicit.length < CHANGELOG_TITLE_MIN || explicit.length > CHANGELOG_TITLE_MAX) {
          issues.push({
            field: 'changelog',
            message: `Changelog-tittel må være mellom ${CHANGELOG_TITLE_MIN} og ${CHANGELOG_TITLE_MAX} tegn.`,
          });
        }
      } else {
        const derived = deriveChangelogTitle({
          changelogBody: parsed.body,
          prTitle,
        });
        if (!derived) {
          issues.push({
            field: 'changelog',
            message:
              'Kunne ikke utlede changelog-tittel. Legg til «Changelog-tittel: …» eller en tydelig første setning.',
          });
        }
      }
    }
  }

  return issues;
}