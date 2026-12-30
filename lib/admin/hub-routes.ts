import { datakilderIndeksHref } from '@/lib/admin/datakilder-indeks/navigation';
import { mapVerktoyQueryToDestination } from '@/lib/admin/ops-tools/placements';
import { routes } from '@/lib/routes';

/** Payload category for «Om Folkets Meninger» (seeded in cms). */
export const ABOUT_BLOG_INBOX_CATEGORY_SLUG = 'om-folkets-meninger';

/** Kanoniske admin-hub-ruter etter moderniseringen. */
export const adminHubRoutes = {
  oversikt: routes.admin,
  varsler: `${routes.admin}/varsler`,
  statistikk: routes.adminStatistikk,
  driftOgHelse: routes.adminDriftOgHelse,
  innsikt: routes.adminRedaksjonsinnsikt,
  godkjenning: `${routes.admin}/godkjenning`,
  kalender: `${routes.admin}/kalender`,
  innhold: {
    sak: `${routes.admin}/innhold/sak-avstemninger`,
    terskelKandidater: `${routes.adminSak}?fane=kandidater`,
    vekkerklokkeRapporter: `${routes.admin}/innhold/vekkerklokke-rapport`,
    redaksjonspult: `${routes.admin}/innhold/redaksjonspult`,
    blogg: `${routes.admin}/innhold/blogg`,
    henvendelser: `${routes.admin}/innhold/henvendelser`,
    innspill: `${routes.admin}/innhold/innspill`,
    kontaktmeldinger: `${routes.admin}/innhold/kontaktmeldinger`,
    begreper: routes.adminGlossary,
    publiseringsstudio: routes.adminPubliseringsstudio,
    hurtigspor: routes.adminHurtigspor,
    nyhetsbrev: `${routes.admin}/innhold/nyhetsbrev`,
    /** Kanonisk — Ord vs. handling vises i Publiseringsstudio. */
    ordVsHandling: `${routes.adminPubliseringsstudio}?fane=ord-vs-handling`,
    /** Kanonisk — Om FM-forslag vises i Publiseringsstudio. */
    omFolketsMeninger: `${routes.adminPubliseringsstudio}?fane=om-folkets-meninger`,
  },
  brukere: {
    liste: `${routes.admin}/brukere`,
    stemmePlus: `${routes.admin}/brukere/stemme-plus`,
  },
  /** @deprecated Drift & verktøy er fjernet — bruk videresendinger. */
  drift: {
    verktoy: routes.adminVerktoy,
    hindsight: routes.adminHindsight,
  },
  data: {
    research: `${routes.admin}/data/research`,
    researchArgumentkart: routes.adminResearchArgumentkart,
    researchCluster: (id: string) =>
      `${routes.admin}/data/research/${encodeURIComponent(id)}`,
    researchTopic: (id: string) =>
      `${routes.admin}/data/research/topics/${encodeURIComponent(id)}`,
    datakilderIndeks: routes.adminDatakilderIndeks,
    /** @deprecated Bruk data.datakilderIndeks */
    kilder: routes.adminDatakilderIndeks,
    /** @deprecated Bruk data.datakilderIndeks */
    embeddings: datakilderIndeksHref('embeddings'),
    valgomatPartistandpunkt: routes.adminValgomatPartistandpunkt,
    appensFremtid: `${routes.admin}/data/appens-fremtid`,
  },
} as const;

export type GodkjenningInboxType =
  | 'alle'
  | 'systemutkast'
  | 'blogg-redaksjon'
  | 'saker-avstemninger'
  | 'vurdering'
  | 'blogginnlegg'
  | 'om-folkets-meninger'
  | 'debattutkast'
  | 'avstemningsutkast'
  | 'sammendrag'
  | 'sak-utkast'
  | 'oversettelser'
  | 'vekkerklokke-rapport'
  | 'innspill-forslag'
  | 'publisering';

export const GODKJENNING_TYPE_LABELS: Record<Exclude<GodkjenningInboxType, 'alle'>, string> = {
  systemutkast: 'Systemutkast',
  'blogg-redaksjon': 'Blogg og debatt',
  'saker-avstemninger': 'Saker og avstemninger',
  vurdering: 'Sammendrag og oversettelser',
  blogginnlegg: 'Blogginnlegg',
  'om-folkets-meninger': 'Om Folkets Meninger',
  debattutkast: 'Debattutkast',
  avstemningsutkast: 'Avstemningsutkast',
  sammendrag: 'Sammendrag',
  'sak-utkast': 'Sak-utkast',
  oversettelser: 'Oversettelser',
  'vekkerklokke-rapport': 'Vekkerklokke-rapporter',
  'innspill-forslag': 'Innspill-forslag',
  publisering: 'SoMe og nyhetsbrev',
};

export function parseGodkjenningType(value: string | null | undefined): GodkjenningInboxType {
  switch (value) {
    case 'systemutkast':
      return 'alle';
    case 'blogg-redaksjon':
    case 'saker-avstemninger':
    case 'vurdering':
    case 'blogginnlegg':
    case 'om-folkets-meninger':
    case 'debattutkast':
    case 'avstemningsutkast':
    case 'sammendrag':
    case 'sak-utkast':
    case 'oversettelser':
    case 'vekkerklokke-rapport':
    case 'innspill-forslag':
    case 'publisering':
    case 'alle':
      return value;
    default:
      return 'alle';
  }
}

export function godkjenningHref(type?: GodkjenningInboxType, extra?: Record<string, string>): string {
  const params = new URLSearchParams();
  if (type && type !== 'alle') params.set('type', type);
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      const trimmed = value.trim();
      if (trimmed) params.set(key, trimmed);
    }
  }
  const qs = params.toString();
  return qs ? `${adminHubRoutes.godkjenning}?${qs}` : adminHubRoutes.godkjenning;
}

function vurderFaneToGodkjenningType(fane: string | null): GodkjenningInboxType {
  switch (fane) {
    case 'blogg':
      return 'blogginnlegg';
    case 'sammendrag':
      return 'sammendrag';
    case 'sak-utkast':
      return 'sak-utkast';
    case 'oversettelser':
      return 'oversettelser';
    case 'reels':
    default:
      return 'alle';
  }
}

export function mapVurderQueryToGodkjenning(search: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const mapped = new URLSearchParams();
  const inboxType = vurderFaneToGodkjenningType(params.get('fane'));
  if (inboxType !== 'alle') mapped.set('type', inboxType);
  const pollId = params.get('pollId')?.trim();
  if (pollId) mapped.set('pollId', pollId);
  const id = params.get('id')?.trim();
  if (id) mapped.set('id', id);
  return `${adminHubRoutes.godkjenning}?${mapped.toString()}`;
}

export type AdminLegacyRedirect = {
  /** Path without query (must start with /dashboard/admin). */
  sourcePath: string;
  /** Fixed destination path (query handled separately when preserveQuery is true). */
  destinationPath: string;
  preserveQuery?: boolean;
  /** Remap query string (e.g. vurder ?fane=). */
  remapSearch?: (search: string) => string;
  /** Tillat /kilde/understi → /mål/understi (kun der det fantes som videresending før). */
  allowSubpathRedirect?: boolean;
};

/** Legacy path → ny rute (uten query). Brukes i next.config og enhetstester. */
export const ADMIN_LEGACY_PATH_REDIRECTS: readonly AdminLegacyRedirect[] = [
  {
    sourcePath: '/dashboard/admin/vurder',
    destinationPath: adminHubRoutes.godkjenning,
    preserveQuery: true,
    remapSearch: mapVurderQueryToGodkjenning,
  },
  {
    sourcePath: '/dashboard/admin/reels',
    destinationPath: adminHubRoutes.godkjenning,
    preserveQuery: true,
    remapSearch: () => adminHubRoutes.godkjenning,
  },
  {
    sourcePath: '/dashboard/admin/sak',
    destinationPath: adminHubRoutes.innhold.sak,
    allowSubpathRedirect: true,
  },
  {
    sourcePath: '/dashboard/admin/blogg',
    destinationPath: `${adminHubRoutes.innhold.publiseringsstudio}?fane=blogg`,
  },
  {
    sourcePath: '/dashboard/admin/innspill',
    destinationPath: adminHubRoutes.innhold.henvendelser,
    preserveQuery: true,
    remapSearch: () => `${adminHubRoutes.innhold.henvendelser}?fane=innspill`,
  },
  {
    sourcePath: '/dashboard/admin/innhold/innspill',
    destinationPath: adminHubRoutes.innhold.henvendelser,
    preserveQuery: true,
    remapSearch: (search) => {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      params.set('fane', 'innspill');
      const qs = params.toString();
      return qs ? `${adminHubRoutes.innhold.henvendelser}?${qs}` : `${adminHubRoutes.innhold.henvendelser}?fane=innspill`;
    },
  },
  {
    sourcePath: '/dashboard/admin/innhold/kontaktmeldinger',
    destinationPath: adminHubRoutes.innhold.henvendelser,
    preserveQuery: true,
    remapSearch: (search) => {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      params.set('fane', 'kontakt');
      const qs = params.toString();
      return qs ? `${adminHubRoutes.innhold.henvendelser}?${qs}` : `${adminHubRoutes.innhold.henvendelser}?fane=kontakt`;
    },
  },
  {
    sourcePath: '/dashboard/admin/stemme-plus',
    destinationPath: adminHubRoutes.brukere.stemmePlus,
  },
  {
    sourcePath: '/dashboard/admin/research',
    destinationPath: adminHubRoutes.data.research,
    allowSubpathRedirect: true,
  },
  {
    sourcePath: '/dashboard/admin/kilder',
    destinationPath: adminHubRoutes.data.datakilderIndeks,
    preserveQuery: true,
    remapSearch: (search) => {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      params.set('fane', 'kilder');
      const qs = params.toString();
      return qs
        ? `${adminHubRoutes.data.datakilderIndeks}?${qs}`
        : datakilderIndeksHref('kilder');
    },
  },
  {
    sourcePath: '/dashboard/admin/embeddings',
    destinationPath: adminHubRoutes.data.datakilderIndeks,
    preserveQuery: true,
    remapSearch: (search) => {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      params.set('fane', 'embeddings');
      const qs = params.toString();
      return qs
        ? `${adminHubRoutes.data.datakilderIndeks}?${qs}`
        : datakilderIndeksHref('embeddings');
    },
  },
  {
    sourcePath: '/dashboard/admin/data/kilder',
    destinationPath: adminHubRoutes.data.datakilderIndeks,
    preserveQuery: true,
    remapSearch: (search) => {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      params.set('fane', 'kilder');
      const qs = params.toString();
      return qs
        ? `${adminHubRoutes.data.datakilderIndeks}?${qs}`
        : datakilderIndeksHref('kilder');
    },
  },
  {
    sourcePath: '/dashboard/admin/data/embeddings',
    destinationPath: adminHubRoutes.data.datakilderIndeks,
    preserveQuery: true,
    remapSearch: (search) => {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      params.set('fane', 'embeddings');
      const qs = params.toString();
      return qs
        ? `${adminHubRoutes.data.datakilderIndeks}?${qs}`
        : datakilderIndeksHref('embeddings');
    },
  },
  {
    sourcePath: '/dashboard/admin/forslag',
    destinationPath: adminHubRoutes.data.appensFremtid,
  },
  {
    sourcePath: '/dashboard/admin/innhold/ord-vs-handling',
    destinationPath: adminHubRoutes.innhold.ordVsHandling,
  },
  {
    sourcePath: '/dashboard/admin/innhold/blogg',
    destinationPath: `${adminHubRoutes.innhold.publiseringsstudio}?fane=blogg`,
  },
  {
    sourcePath: '/dashboard/admin/innhold/terskel-kandidater',
    destinationPath: adminHubRoutes.innhold.terskelKandidater,
    preserveQuery: true,
    remapSearch: (search) => {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      params.set('fane', 'kandidater');
      const qs = params.toString();
      return qs ? `${adminHubRoutes.innhold.sak}?${qs}` : adminHubRoutes.innhold.terskelKandidater;
    },
  },
  {
    sourcePath: '/dashboard/admin/innhold/redaksjonspult/gjennomgang',
    destinationPath: adminHubRoutes.godkjenning,
    preserveQuery: true,
    remapSearch: (search) => {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      const item = params.get('item')?.trim();
      if (item) return godkjenningHref('alle', { item });
      return godkjenningHref('alle');
    },
  },
  {
    sourcePath: '/dashboard/admin/innhold/redaksjonspult',
    destinationPath: adminHubRoutes.godkjenning,
    preserveQuery: true,
    remapSearch: () => godkjenningHref('alle'),
  },
  {
    sourcePath: '/dashboard/admin/innhold/vekkerklokke-rapport',
    destinationPath: adminHubRoutes.godkjenning,
    preserveQuery: true,
    remapSearch: (search) => {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      const id = params.get('id')?.trim();
      if (id) {
        return godkjenningHref('vekkerklokke-rapport', {
          item: `vekkerklokke-rapport:${id}`,
        });
      }
      return godkjenningHref('vekkerklokke-rapport');
    },
  },
  {
    sourcePath: '/dashboard/admin/oppgaver',
    destinationPath: adminHubRoutes.oversikt,
  },
  {
    sourcePath: '/dashboard/admin/verktoy',
    destinationPath: adminHubRoutes.statistikk,
    preserveQuery: true,
    remapSearch: mapVerktoyQueryToDestination,
  },
  {
    sourcePath: '/dashboard/admin/hindsight',
    destinationPath: adminHubRoutes.data.research,
    preserveQuery: true,
    remapSearch: () => `${adminHubRoutes.data.research}?verktoy=ai-minne`,
  },
  {
    sourcePath: '/dashboard/admin/oppfanget',
    destinationPath: adminHubRoutes.data.research,
    preserveQuery: true,
  },
] as const;

export function resolveAdminLegacyRedirect(
  pathname: string,
  search: string,
): string | null {
  const normalized = pathname.replace(/\/+$/, '') || '/';

  const exact = ADMIN_LEGACY_PATH_REDIRECTS.find((row) => row.sourcePath === normalized);
  const match =
    exact ??
    ADMIN_LEGACY_PATH_REDIRECTS.find((row) => {
      if (row.sourcePath === '/dashboard/admin') return false;
      if (!row.allowSubpathRedirect) return false;
      return normalized.startsWith(`${row.sourcePath}/`);
    });

  if (!match) return null;

  if (match.remapSearch) {
    const normalizedSearch = search
      ? search.startsWith('?')
        ? search
        : `?${search}`
      : '';
    return match.remapSearch(normalizedSearch);
  }

  let dest = match.destinationPath;
  if (normalized !== match.sourcePath && normalized.startsWith(`${match.sourcePath}/`)) {
    const suffix = normalized.slice(match.sourcePath.length);
    dest = `${match.destinationPath.replace(/\/+$/, '')}${suffix}`;
  }

  if (match.preserveQuery && search && !match.remapSearch) {
    return `${dest}${search.startsWith('?') ? search : `?${search}`}`;
  }

  return dest;
}

export function aboutBlogCategoryMatches(categorySlug: string | null | undefined): boolean {
  return categorySlug?.trim() === ABOUT_BLOG_INBOX_CATEGORY_SLUG;
}