import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import type { AdminRecommendationItem, AdminRecommendationLink } from '@/lib/admin/analytics/recommendations.types';
import { routes } from '@/lib/routes';

export type AdminStatistikkTabAction = 'trafikk-innhold' | 'ytelse-seo';

export type RecommendationMappedAction =
  | {
      type: 'link';
      label: string;
      href: string;
      variant: 'primary' | 'secondary';
    }
  | {
      type: 'stat_tab';
      label: string;
      tab: AdminStatistikkTabAction;
      variant: 'primary';
    };

export type RecommendationActionContext = {
  /** Public site path fallback when item has no links (e.g. «Åpne siden»). */
  secondaryPublicPath?: string | null;
};

const AGGREGATE_ISSUE_PATHS = new Set([
  '/dashboard/saker',
  '/dashboard/utforsk',
  '/saker',
  routes.saker,
]);

function normalizePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed.startsWith('/')) return `/${trimmed}`;
  return trimmed.split(/[?#]/)[0] ?? trimmed;
}

function pickPublicPath(links: AdminRecommendationLink[]): string | null {
  for (const link of links) {
    const path = normalizePath(link.path);
    if (path && !path.startsWith('//')) return path;
  }
  return null;
}

function pickBlogPostPath(links: AdminRecommendationLink[]): string | null {
  for (const link of links) {
    const path = normalizePath(link.path);
    if (path.startsWith('/blogg/') && path !== '/blogg') return path;
  }
  return null;
}

export function parseIssueIdFromPublicPath(path: string | null | undefined): string | null {
  if (!path) return null;
  const normalized = normalizePath(path);
  const patterns = [
    /^\/dashboard\/sak\/([^/?#]+)/,
    /^\/saker\/([^/?#]+)/,
    /^\/dashboard\/saker\/([^/?#]+)/,
  ];
  for (const re of patterns) {
    const m = normalized.match(re);
    if (m?.[1]) return decodeURIComponent(m[1]);
  }
  return null;
}

export function parsePoliticianIdFromPublicPath(path: string | null | undefined): string | null {
  if (!path) return null;
  const normalized = normalizePath(path);
  const m = normalized.match(/^\/dashboard\/politikere\/([^/?#]+)/);
  return m?.[1] ? decodeURIComponent(m[1]) : null;
}

function refIssueId(item: AdminRecommendationItem): string | null {
  if (item.ref?.type === 'issue' && item.ref.id?.trim()) {
    return item.ref.id.trim();
  }
  return null;
}

function refPoliticianId(item: AdminRecommendationItem): string | null {
  if (item.ref?.type === 'politician' && item.ref.id?.trim()) {
    return item.ref.id.trim();
  }
  return null;
}

function resolveIssueId(item: AdminRecommendationItem, publicPath: string | null): string | null {
  const fromRef = refIssueId(item);
  if (fromRef) return fromRef;
  const fromPath = parseIssueIdFromPublicPath(publicPath);
  if (fromPath) return fromPath;
  for (const link of item.links) {
    const id = parseIssueIdFromPublicPath(link.path);
    if (id) return id;
  }
  return null;
}

function resolvePoliticianId(item: AdminRecommendationItem, publicPath: string | null): string | null {
  const fromRef = refPoliticianId(item);
  if (fromRef) return fromRef;
  const fromPath = parsePoliticianIdFromPublicPath(publicPath);
  if (fromPath) return fromPath;
  for (const link of item.links) {
    const id = parsePoliticianIdFromPublicPath(link.path);
    if (id) return id;
  }
  return null;
}

function isAggregateIssueContext(item: AdminRecommendationItem, publicPath: string | null): boolean {
  if (resolveIssueId(item, publicPath)) return false;
  const paths = [
    publicPath,
    ...item.links.map((l) => normalizePath(l.path)),
  ].filter((p): p is string => Boolean(p));
  return paths.some((path) => AGGREGATE_ISSUE_PATHS.has(path));
}

function secondaryPublicAction(
  publicPath: string | null,
  label = 'Åpne siden',
): RecommendationMappedAction | null {
  if (!publicPath) return null;
  return {
    type: 'link',
    label,
    href: normalizePath(publicPath),
    variant: 'secondary',
  };
}

function mapBlogTopicActions(
  item: AdminRecommendationItem,
  publicPath: string | null,
): RecommendationMappedAction[] {
  const blogPostPath = pickBlogPostPath(item.links);
  const actions: RecommendationMappedAction[] = [];

  if (blogPostPath) {
    actions.push({
      type: 'link',
      label: 'Åpne i bloggredaksjonen',
      href: '/api/admin/cms-sso',
      variant: 'primary',
    });
  } else {
    actions.push({
      type: 'link',
      label: 'Skriv blogginnlegg',
      href: '/api/admin/cms-sso',
      variant: 'primary',
    });
    actions.push({
      type: 'link',
      label: 'Se bloggutkast',
      href: godkjenningHref('blogginnlegg'),
      variant: 'secondary',
    });
  }

  const secondary =
    secondaryPublicAction(publicPath ?? blogPostPath, 'Åpne blogginnlegget') ??
    secondaryPublicAction(publicPath, 'Åpne siden');
  if (secondary) actions.push(secondary);

  return dedupeActions(actions);
}

function mapIssueActions(
  item: AdminRecommendationItem,
  publicPath: string | null,
): RecommendationMappedAction[] {
  const issueId = resolveIssueId(item, publicPath);

  if (issueId) {
    const actions: RecommendationMappedAction[] = [
      {
        type: 'link',
        label: 'Administrer sak',
        href: routes.adminSakPoll(issueId),
        variant: 'primary',
      },
    ];
    const profilePath =
      publicPath && parseIssueIdFromPublicPath(publicPath) === issueId
        ? publicPath
        : routes.sak(issueId);
    const secondary = secondaryPublicAction(profilePath, 'Åpne saken');
    if (secondary) actions.push(secondary);
    return dedupeActions(actions);
  }

  if (isAggregateIssueContext(item, publicPath)) {
    const actions: RecommendationMappedAction[] = [
      {
        type: 'link',
        label: 'Se terskelkandidater',
        href: adminHubRoutes.innhold.terskelKandidater,
        variant: 'primary',
      },
    ];
    const secondary = secondaryPublicAction(publicPath, 'Åpne siden');
    if (secondary) actions.push(secondary);
    return dedupeActions(actions);
  }

  const actions: RecommendationMappedAction[] = [
    {
      type: 'link',
      label: 'Administrer saker',
      href: routes.adminSak,
      variant: 'primary',
    },
  ];
  const secondary = secondaryPublicAction(publicPath, 'Åpne siden');
  if (secondary) actions.push(secondary);
  return dedupeActions(actions);
}

function mapPoliticianActions(
  item: AdminRecommendationItem,
  publicPath: string | null,
): RecommendationMappedAction[] {
  const politicianId = resolvePoliticianId(item, publicPath);

  if (politicianId) {
    const profilePath = routes.politiker(politicianId);
    return dedupeActions([
      {
        type: 'link',
        label: 'Åpne profil',
        href: profilePath,
        variant: 'primary',
      },
    ]);
  }

  const secondary = secondaryPublicAction(publicPath, 'Åpne siden');
  return secondary ? [secondary] : [];
}

function mapTrendActions(
  item: AdminRecommendationItem,
  publicPath: string | null,
): RecommendationMappedAction[] {
  const path = publicPath ?? '';
  const actions: RecommendationMappedAction[] = [];

  if (path.includes('/folkets-meninger') || path.includes('folkets-meninger')) {
    actions.push({
      type: 'link',
      label: 'Åpne debattutkast',
      href: routes.adminResearchDebateDrafts,
      variant: 'primary',
    });
  } else if (path.includes('/blogg')) {
    actions.push({
      type: 'link',
      label: 'Åpne i bloggredaksjonen',
      href: '/api/admin/cms-sso',
      variant: 'primary',
    });
  } else {
    actions.push({
      type: 'stat_tab',
      label: 'Se i Trafikk-fanen',
      tab: 'trafikk-innhold',
      variant: 'primary',
    });
  }

  const secondary = secondaryPublicAction(publicPath, 'Åpne siden');
  if (secondary) actions.push(secondary);

  return dedupeActions(actions);
}

function mapErrorLikeActions(publicPath: string | null): RecommendationMappedAction[] {
  const actions: RecommendationMappedAction[] = [
    {
      type: 'link',
      label: 'Se feil',
      href: `${adminHubRoutes.driftOgHelse}#admin-drift-glitchtip`,
      variant: 'primary',
    },
  ];
  const secondary = secondaryPublicAction(publicPath, 'Åpne siden');
  if (secondary) actions.push(secondary);
  return actions;
}

function dedupeActions(actions: RecommendationMappedAction[]): RecommendationMappedAction[] {
  const seen = new Set<string>();
  const out: RecommendationMappedAction[] = [];
  for (const action of actions) {
    const key =
      action.type === 'stat_tab'
        ? `tab:${action.tab}:${action.variant}:${action.label}`
        : `link:${action.href}:${action.variant}:${action.label}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(action);
  }
  return out;
}

export function looksLikeErrorRecommendation(item: AdminRecommendationItem): boolean {
  const blob = `${item.title} ${item.reason}`.toLowerCase();
  if (/\b[45]\d{2}\b/.test(blob) || blob.includes('4xx') || blob.includes('5xx')) return true;
  if (blob.includes('http-feil') || blob.includes('statuskode')) return true;
  if (/\b(krasj|crash|unntak|exception)\b/.test(blob)) return true;
  if (/\b404-feil\b/.test(blob) || /\bmange\s+404\b/.test(blob)) return true;
  if (
    blob.includes('traefik') &&
    (blob.includes('404') || blob.includes('4xx') || blob.includes('5xx') || blob.includes('feilrate'))
  ) {
    return true;
  }
  return false;
}

export function capRecommendationActions(
  actions: RecommendationMappedAction[],
  max = 2,
): RecommendationMappedAction[] {
  if (actions.length <= max) return actions;
  const primary = actions.filter((a) => a.variant === 'primary');
  const secondary = actions.filter((a) => a.variant === 'secondary');
  const out: RecommendationMappedAction[] = [];
  for (const action of [...primary, ...secondary]) {
    if (out.length >= max) break;
    const key =
      action.type === 'stat_tab'
        ? `tab:${action.tab}`
        : `link:${action.href}:${action.label}`;
    if (out.some((existing) => {
      const existingKey =
        existing.type === 'stat_tab'
          ? `tab:${existing.tab}`
          : `link:${existing.href}:${existing.label}`;
      return existingKey === key;
    })) {
      continue;
    }
    out.push(action);
  }
  return out;
}

/**
 * Maps one recommendation item to primary/secondary actions in fm-admin.
 */
export function mapRecommendationActions(
  item: AdminRecommendationItem,
  context: RecommendationActionContext = {},
): RecommendationMappedAction[] {
  const publicPath = context.secondaryPublicPath ?? pickPublicPath(item.links);

  let actions: RecommendationMappedAction[];
  if (looksLikeErrorRecommendation(item)) {
    actions = mapErrorLikeActions(publicPath);
  } else {
    switch (item.kind) {
      case 'blog_topic':
        actions = mapBlogTopicActions(item, publicPath);
        break;
      case 'issue':
        actions = mapIssueActions(item, publicPath);
        break;
      case 'politician':
        actions = mapPoliticianActions(item, publicPath);
        break;
      case 'trend':
        actions = mapTrendActions(item, publicPath);
        break;
      default: {
        const _exhaustive: never = item.kind;
        actions = _exhaustive;
      }
    }
  }

  return capRecommendationActions(actions);
}

/** Fallback when recommendation has no kind-specific mapping or empty item. */
export function mapRecommendationActionsFallback(
  links: AdminRecommendationLink[] = [],
): RecommendationMappedAction[] {
  const publicPath = pickPublicPath(links);
  const actions: RecommendationMappedAction[] = [
    {
      type: 'stat_tab',
      label: 'Se i Trafikk-fanen',
      tab: 'trafikk-innhold',
      variant: 'primary',
    },
  ];
  const secondary = secondaryPublicAction(publicPath, 'Åpne siden');
  if (secondary) actions.push(secondary);
  return capRecommendationActions(actions);
}