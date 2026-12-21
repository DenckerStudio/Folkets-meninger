import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import type { AdminRecommendationItem, AdminRecommendationLink } from '@/lib/admin/analytics/recommendations.types';
import { routes } from '@/lib/routes';

export type AdminStatistikkTabAction = 'trafikk' | 'feil';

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

function normalizePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed.startsWith('/')) return `/${trimmed}`;
  return trimmed;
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
  const issueId =
    parseIssueIdFromPublicPath(publicPath) ??
    item.links
      .map((l) => parseIssueIdFromPublicPath(l.path))
      .find((id): id is string => Boolean(id)) ??
    null;

  const actions: RecommendationMappedAction[] = issueId
    ? [
        {
          type: 'link',
          label: 'Administrer sak',
          href: routes.adminSakPoll(issueId),
          variant: 'primary',
        },
      ]
    : [
        {
          type: 'link',
          label: 'Administrer saker',
          href: routes.adminSak,
          variant: 'primary',
        },
        {
          type: 'link',
          label: 'Opprett avstemning',
          href: adminHubRoutes.innhold.sak,
          variant: 'secondary',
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
  const actions: RecommendationMappedAction[] = [
    {
      type: 'link',
      label: 'Sjekk i valgomat',
      href: routes.adminValgomatPartistandpunkt,
      variant: 'primary',
    },
  ];

  const secondary = secondaryPublicAction(publicPath, 'Åpne siden');
  if (secondary) actions.push(secondary);

  return dedupeActions(actions);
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
    actions.push({
      type: 'link',
      label: 'Administrer meninger',
      href: routes.adminResearchDebateDrafts,
      variant: 'secondary',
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
      tab: 'trafikk',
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
      type: 'stat_tab',
      label: 'Se feil',
      tab: 'feil',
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

function looksLikeErrorRecommendation(item: AdminRecommendationItem): boolean {
  const blob = `${item.title} ${item.reason}`.toLowerCase();
  return (
    blob.includes('feil') ||
    blob.includes('4xx') ||
    blob.includes('5xx') ||
    blob.includes('http-feil') ||
    blob.includes('traefik')
  );
}

/**
 * Maps one recommendation item to primary/secondary actions in fm-admin.
 */
export function mapRecommendationActions(
  item: AdminRecommendationItem,
  context: RecommendationActionContext = {},
): RecommendationMappedAction[] {
  const publicPath = context.secondaryPublicPath ?? pickPublicPath(item.links);

  if (looksLikeErrorRecommendation(item)) {
    return mapErrorLikeActions(publicPath);
  }

  switch (item.kind) {
    case 'blog_topic':
      return mapBlogTopicActions(item, publicPath);
    case 'issue':
      return mapIssueActions(item, publicPath);
    case 'politician':
      return mapPoliticianActions(item, publicPath);
    case 'trend':
      return mapTrendActions(item, publicPath);
    default: {
      const _exhaustive: never = item.kind;
      return _exhaustive;
    }
  }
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
      tab: 'trafikk',
      variant: 'primary',
    },
  ];
  const secondary = secondaryPublicAction(publicPath, 'Åpne siden');
  if (secondary) actions.push(secondary);
  return actions;
}