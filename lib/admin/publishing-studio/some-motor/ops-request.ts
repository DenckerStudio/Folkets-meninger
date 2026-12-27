import { isValidBlogSlug, normalizeBlogSlug } from '@/lib/blog/slug';
import type { SomeMotorAutoSourceKind } from '@/lib/admin/publishing-studio/some-motor/types';

export type SomeMotorOpsScope = 'all' | 'blog' | 'non_blog';

export type SomeMotorOpsGenerateBody = {
  scope: SomeMotorOpsScope;
  /** Kun for tester og feilsøking — blokkerer ikke n8n. */
  sync: boolean;
  /** Returnerer kandidater og tekst uten å lagre utkast (krever sync eller gir 200 med detaljer). */
  dryRun: boolean;
  excludeBlogSlugs: ReadonlySet<string> | null;
};

export type ParseSomeMotorOpsBodyResult =
  | { ok: true; body: SomeMotorOpsGenerateBody }
  | { ok: false; error: string };

const OPS_SCOPES = new Set<SomeMotorOpsScope>(['all', 'blog', 'non_blog']);

export const SOME_MOTOR_NON_BLOG_SOURCE_KINDS: SomeMotorAutoSourceKind[] = [
  'stortinget_activity',
  'traffic',
  'search',
  'ord_vs_handling',
  'debatten',
];

const MAX_EXCLUDE_BLOG_SLUGS = 2_000;

function parseScope(raw: unknown): SomeMotorOpsScope | 'invalid' {
  if (raw === undefined || raw === null) return 'all';
  if (typeof raw !== 'string') return 'invalid';
  const trimmed = raw.trim();
  if (!OPS_SCOPES.has(trimmed as SomeMotorOpsScope)) return 'invalid';
  return trimmed as SomeMotorOpsScope;
}

function parseExcludeBlogSlugs(raw: unknown): { ok: true; slugs: ReadonlySet<string> | null } | { ok: false } {
  if (raw === undefined) {
    return { ok: true, slugs: null };
  }
  if (!Array.isArray(raw)) {
    return { ok: false };
  }
  if (raw.length > MAX_EXCLUDE_BLOG_SLUGS) {
    return { ok: false };
  }
  const slugs = new Set<string>();
  for (const entry of raw) {
    if (typeof entry !== 'string') {
      return { ok: false };
    }
    const normalized = normalizeBlogSlug(entry);
    if (!isValidBlogSlug(normalized)) {
      return { ok: false };
    }
    slugs.add(normalized);
  }
  return { ok: true, slugs };
}

export function parseSomeMotorOpsGenerateBody(raw: unknown): ParseSomeMotorOpsBodyResult {
  if (raw !== undefined && raw !== null && (typeof raw !== 'object' || Array.isArray(raw))) {
    return { ok: false, error: 'Ugyldig JSON-body.' };
  }

  const record = (raw ?? {}) as Record<string, unknown>;
  const scopeParsed = parseScope(record.scope);
  if (scopeParsed === 'invalid') {
    return {
      ok: false,
      error: 'Ugyldig scope — bruk "all", "blog" eller "non_blog".',
    };
  }

  const excludeParsed = parseExcludeBlogSlugs(record.excludeBlogSlugs);
  if (!excludeParsed.ok) {
    return {
      ok: false,
      error:
        'Ugyldig excludeBlogSlugs — må være en liste med gyldige blogg-slugs (a–z, 0–9, bindestrek).',
    };
  }

  const sync = record.sync === true;
  const dryRun = record.dryRun === true;
  return {
    ok: true,
    body: {
      scope: scopeParsed,
      sync,
      dryRun,
      excludeBlogSlugs: excludeParsed.slugs,
    },
  };
}

export async function readSomeMotorOpsGenerateBody(request: Request): Promise<ParseSomeMotorOpsBodyResult> {
  try {
    const text = await request.text();
    if (!text.trim()) {
      return parseSomeMotorOpsGenerateBody({});
    }
    const raw = JSON.parse(text) as unknown;
    return parseSomeMotorOpsGenerateBody(raw);
  } catch {
    return { ok: false, error: 'Ugyldig JSON-body.' };
  }
}

export function scopeToSourceKinds(scope: SomeMotorOpsScope): SomeMotorAutoSourceKind[] | undefined {
  if (scope === 'blog') return ['blog'];
  if (scope === 'non_blog') return [...SOME_MOTOR_NON_BLOG_SOURCE_KINDS];
  return undefined;
}

export function runOptionsFromOpsBody(body: SomeMotorOpsGenerateBody): {
  sourceKinds?: SomeMotorAutoSourceKind[];
  excludeBlogSlugs?: ReadonlySet<string>;
  dryRun?: boolean;
} {
  const sourceKinds = scopeToSourceKinds(body.scope);
  const exclude = body.excludeBlogSlugs;

  const out: {
    sourceKinds?: SomeMotorAutoSourceKind[];
    excludeBlogSlugs?: ReadonlySet<string>;
    dryRun?: boolean;
  } = {};

  if (sourceKinds) {
    out.sourceKinds = sourceKinds;
  }
  if (exclude && exclude.size > 0) {
    out.excludeBlogSlugs = exclude;
  }
  if (body.dryRun) {
    out.dryRun = true;
  }
  return out;
}