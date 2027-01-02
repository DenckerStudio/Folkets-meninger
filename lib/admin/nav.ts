import type { ComponentType } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Database,
  Gavel,
  Inbox,
  LayoutDashboard,
  Lightbulb,
  ListChecks,
  Mail,
  Megaphone,
  Bell,
  Radar,
  Scale,
  Sparkles,
  Users,
} from 'lucide-react';
import { CivicHeart } from '@/components/icons/civic';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { publiseringsstudioApprovalHref } from '@/lib/admin/publishing-studio/navigation';
import { isStemmePlusProductPaused } from '@/lib/product/flags';
import { routes } from '@/lib/routes';

export type AdminNavItem = {
  id: string;
  title: string;
  description: string;
  badgeCountKey?: string;
  href?: string;
  external?: boolean;
  externalAriaLabel?: string;
  icon: ComponentType<{ className?: string }>;
  status: 'active' | 'coming';
};

export type AdminHubNavSection = {
  id: string;
  label: string;
  items: AdminNavItem[];
};

/** Sider som ikke vises i sidemenyen, men skal være søkbare i Cmd+K. */
export const adminHubCommandSearchExtras: AdminNavItem[] = [
  {
    id: 'godkjenning',
    title: 'Utkastkø',
    description: 'Godkjenning i publiseringsstudioet',
    href: adminHubRoutes.godkjenning,
    icon: ClipboardCheck,
    status: 'active',
  },
  {
    id: 'varsler',
    title: 'Varsler',
    description: 'Admin-varsler, push-innstillinger og innboks',
    href: adminHubRoutes.varsler,
    icon: Bell,
    status: 'active',
  },
  {
    id: 'vekkerklokke-rapport',
    title: 'Rapportutkast (vekkerklokke)',
    description: 'Utkast til Stortingsrapport — sendes kun manuelt av Mathias',
    href: adminHubRoutes.innhold.vekkerklokkeRapporter,
    icon: Radar,
    status: 'active',
  },
  {
    id: 'argumentkart',
    title: 'Argumentkart',
    description: 'Ukentlige argumentoversikter per tema',
    href: adminHubRoutes.data.researchArgumentkart,
    icon: Scale,
    status: 'active',
  },
];

/** Toppnivå i sidemenyen — én kilde for sidebar, mobilmeny og kommandomeny. */
export const adminHubSections: AdminHubNavSection[] = [
  {
    id: 'oversikt',
    label: 'Oversikt',
    items: [
      {
        id: 'oversikt',
        title: 'Oversikt',
        description: 'Utkastkø, statistikk og snarveier',
        href: adminHubRoutes.oversikt,
        icon: LayoutDashboard,
        status: 'active',
      },
      {
        id: 'statistikk',
        title: 'Statistikk',
        description: 'Plattformtall, trafikk, engasjement, ytelse og eksport',
        href: adminHubRoutes.statistikk,
        icon: BarChart3,
        status: 'active',
      },
      {
        id: 'redaksjonsinnsikt',
        title: 'Hva lurer folk på?',
        description: 'Mest lest, søk og Formbricks — lag redaksjonelle utkast',
        href: adminHubRoutes.innsikt,
        icon: Sparkles,
        status: 'active',
      },
      {
        id: 'drift-og-helse',
        title: 'Drift og helse',
        description: 'Oppetid, feil, n8n, server, GPU og lokal AI',
        href: adminHubRoutes.driftOgHelse,
        icon: Activity,
        status: 'active',
      },
    ],
  },
  {
    id: 'publisering',
    label: 'Publisering',
    items: [
      {
        id: 'publiseringsstudio',
        title: 'Publiseringsstudio',
        description: 'Godkjenning, arkiv, blogg, SoMe og nyhetsbrev',
        href: publiseringsstudioApprovalHref(),
        badgeCountKey: 'godkjenning_pending',
        icon: Megaphone,
        status: 'active',
      },
      {
        id: 'nyhetsbrev',
        title: 'Nyhetsbrev',
        description: 'Ukentlig nyhetsbrev med godkjenning og Listmonk-planlegging',
        href: adminHubRoutes.innhold.nyhetsbrev,
        icon: Mail,
        status: 'active',
      },
      {
        id: 'redaksjonell-kalender',
        title: 'Redaksjonell kalender',
        description: 'Blogg, nyhetsbrev og sosiale medier på tvers av kanaler',
        href: adminHubRoutes.kalender,
        icon: CalendarDays,
        status: 'active',
      },
    ],
  },
  {
    id: 'saker-research',
    label: 'Saker og research',
    items: [
      {
        id: 'sak-avstemning',
        title: 'Sak-avstemninger',
        description: 'Opprett og rediger avstemninger på Stortingssaker',
        href: adminHubRoutes.innhold.sak,
        icon: Gavel,
        status: 'active',
      },
      {
        id: 'valgomat-partistandpunkt',
        title: 'Valgomat',
        description: 'Påstander og godkjenning av partistandpunkt',
        href: adminHubRoutes.data.valgomatPartistandpunkt,
        icon: ListChecks,
        status: 'active',
      },
      {
        id: 'begrepsliste',
        title: 'Begrepsliste',
        description: 'Forklaringer på sentrale stortings- og politikkord',
        href: adminHubRoutes.innhold.begreper,
        icon: BookOpen,
        status: 'active',
      },
      {
        id: 'research',
        title: 'Research',
        description: 'Saker og aksjoner vi har fanget opp',
        href: adminHubRoutes.data.research,
        icon: Radar,
        status: 'active',
      },
      {
        id: 'datakilder-indeks',
        title: 'Datakilder og indeks',
        description: 'Kilder, Meilisearch, pgvector og innhentingstjenester',
        href: adminHubRoutes.data.datakilderIndeks,
        icon: Database,
        status: 'active',
      },
    ],
  },
  {
    id: 'brukere',
    label: 'Brukere',
    items: [
      {
        id: 'brukere',
        title: 'Brukere',
        description: 'Roller og tilganger for administratorer',
        href: adminHubRoutes.brukere.liste,
        icon: Users,
        status: 'active',
      },
      {
        id: 'stemme-plus',
        title: isStemmePlusProductPaused() ? 'Støttemål' : 'Stemme+',
        description: isStemmePlusProductPaused()
          ? 'Fellesskapets støttemål på forsiden'
          : 'Manuell tildeling av støttemedlemskap',
        href: adminHubRoutes.brukere.stemmePlus,
        icon: CivicHeart,
        status: 'active',
      },
      {
        id: 'henvendelser',
        title: 'Henvendelser',
        description: 'Innspill fra nettsiden og kontakt fra dashbordet',
        href: adminHubRoutes.innhold.henvendelser,
        icon: Inbox,
        status: 'active',
        badgeCountKey: 'henvendelser_ny',
      },
      {
        id: 'appens-fremtid',
        title: 'Appens fremtid',
        description: 'Forslag, endringslogg og veikart',
        href: adminHubRoutes.data.appensFremtid,
        icon: Lightbulb,
        status: 'active',
      },
    ],
  },
];

/** Flatt liste for bakoverkompatible tester. */
export const adminNavItems: AdminNavItem[] = [
  ...adminHubSections.flatMap((section) => section.items),
  ...adminHubCommandSearchExtras,
];

export const adminHubNavItem: AdminNavItem = adminHubSections[0]!.items[0]!;

export function splitAdminNavHref(href: string): { path: string; query: URLSearchParams } {
  const [rawPath, queryString] = href.split('?');
  const path = (rawPath.replace(/\/$/, '') || '/') as string;
  return { path, query: new URLSearchParams(queryString ?? '') };
}

export function isAdminPath(pathname: string): boolean {
  return pathname === routes.admin || pathname.startsWith(`${routes.admin}/`);
}

/** Tittel i topplinjen ut fra aktiv admin-rute (lengste treff). */
export function resolveAdminHeaderTitle(pathname: string, search = ''): string {
  const path = pathname.replace(/\/$/, '') || '/';
  const currentQuery = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  // Hovedinngangen peker på godkjenning, men alle studiofaner har samme sidetittel.
  if (path === adminHubRoutes.innhold.publiseringsstudio ||
      path.startsWith(`${adminHubRoutes.innhold.publiseringsstudio}/`)) {
    return 'Publiseringsstudio';
  }
  let best: { href: string; title: string; pathLen: number } | null = null;

  for (const section of adminHubSections) {
    for (const item of section.items) {
      if (!item.href || item.status !== 'active') continue;
      const { path: hrefPath, query: hrefQuery } = splitAdminNavHref(item.href);
      if (path !== hrefPath && !path.startsWith(`${hrefPath}/`)) continue;

      if ([...hrefQuery.keys()].length > 0) {
        let queryMatch = path === hrefPath;
        for (const [key, value] of hrefQuery) {
          if (currentQuery.get(key) !== value) {
            queryMatch = false;
            break;
          }
        }
        if (!queryMatch) continue;
      }

      if (!best || hrefPath.length > best.pathLen) {
        best = { href: item.href, title: item.title, pathLen: hrefPath.length };
      }
    }
  }

  for (const item of adminHubCommandSearchExtras) {
    if (!item.href) continue;
    const { path: hrefPath } = splitAdminNavHref(item.href);
    if (path === hrefPath || path.startsWith(`${hrefPath}/`)) {
      return item.title;
    }
  }

  if (best) return best.title;

  if (path.startsWith(adminHubRoutes.data.datakilderIndeks)) {
    return 'Datakilder og indeks';
  }

  if (path.startsWith(routes.admin)) return 'Oversikt';
  return 'Admin-hub';
}

export function adminNavIsActive(pathname: string, href: string, search = ''): boolean {
  const normPath = pathname.replace(/\/$/, '') || '/';
  const { path: hrefPath, query: hrefQuery } = splitAdminNavHref(href);
  const currentQuery = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  if (hrefPath === routes.admin) {
    return normPath === routes.admin;
  }

  if (hrefPath === adminHubRoutes.innhold.publiseringsstudio &&
      hrefQuery.get('fane') === 'godkjenning' && [...hrefQuery.keys()].length === 1) {
    return normPath === hrefPath || normPath === adminHubRoutes.godkjenning;
  }

  if (hrefPath === adminHubRoutes.godkjenning) {
    if (
      normPath === adminHubRoutes.innhold.vekkerklokkeRapporter ||
      normPath.startsWith(`${adminHubRoutes.innhold.vekkerklokkeRapporter}/`)
    ) {
      return true;
    }
    if (
      normPath === adminHubRoutes.godkjenning &&
      currentQuery.get('type') === 'vekkerklokke-rapport'
    ) {
      return true;
    }
    return normPath === adminHubRoutes.godkjenning;
  }

  if ([...hrefQuery.keys()].length > 0) {
    if (normPath !== hrefPath) return false;
    for (const [key, value] of hrefQuery) {
      if (currentQuery.get(key) !== value) return false;
    }
    return true;
  }

  if (hrefPath === adminHubRoutes.innhold.publiseringsstudio) {
    return normPath === hrefPath;
  }

  if (hrefPath === adminHubRoutes.data.research) {
    return (
      normPath === hrefPath ||
      normPath.startsWith(`${hrefPath}/`) ||
      normPath === adminHubRoutes.data.researchArgumentkart ||
      normPath.startsWith(`${adminHubRoutes.data.researchArgumentkart}/`)
    );
  }

  return normPath === hrefPath || normPath.startsWith(`${hrefPath}/`);
}

export function adminCommandActions(): Array<{
  id: string;
  label: string;
  href: string;
  keywords: string[];
}> {
  return [
    {
      id: 'cmd-godkjenning',
      label: 'Gå til utkastkøen',
      href: adminHubRoutes.godkjenning,
      keywords: ['vurder', 'innboks', 'utkast', 'godkjenning'],
    },
    {
      id: 'cmd-vekkerklokke',
      label: 'Rapportutkast (vekkerklokke)',
      href: adminHubRoutes.innhold.vekkerklokkeRapporter,
      keywords: ['vekkerklokke', 'rapport', 'stortingsrapport', 'utkast'],
    },
    {
      id: 'cmd-argumentkart',
      label: 'Argumentkart',
      href: adminHubRoutes.data.researchArgumentkart,
      keywords: ['argument', 'kart', 'research', 'tema'],
    },
    {
      id: 'cmd-redaksjonsinnsikt',
      label: 'Åpne Hva lurer folk på?',
      href: adminHubRoutes.innsikt,
      keywords: ['innsikt', 'søk', 'formbricks', 'trafikk', 'utkast'],
    },
    {
      id: 'cmd-redaksjonell-kalender',
      label: 'Redaksjonell kalender',
      href: adminHubRoutes.kalender,
      keywords: ['blogg', 'nyhetsbrev', 'postiz', 'listmonk', 'planlagt', 'publiseringsplan'],
    },
    {
      id: 'cmd-innhold-publiseringsstudio',
      label: 'Åpne publiseringsstudio',
      href: adminHubRoutes.innhold.publiseringsstudio,
      keywords: ['some', 'nyhetsbrev', 'postiz', 'listmonk', 'sosiale medier', 'blogg'],
    },
    {
      id: 'cmd-innhold-publiseringsstudio-blogg',
      label: 'Bloggutkast i publiseringsstudio',
      href: `${adminHubRoutes.innhold.publiseringsstudio}?fane=blogg`,
      keywords: ['artikler', 'blogg', 'redaksjon'],
    },
    {
      id: 'cmd-innhold-publiseringsstudio-ord',
      label: 'Ord vs. handling — løftesjekk',
      href: adminHubRoutes.innhold.ordVsHandling,
      keywords: ['løfte', 'faktakvittering', 'storting', 'hindsight', 'stemte mot'],
    },
    {
      id: 'cmd-innhold-publiseringsstudio-om-fm',
      label: 'Om Folkets Meninger — utkast',
      href: adminHubRoutes.innhold.omFolketsMeninger,
      keywords: ['om folkets meninger', 'forslag'],
    },
    {
      id: 'cmd-innhold-innspill',
      label: 'Innspill-innboks',
      href: adminHubRoutes.innhold.innspill,
      keywords: ['tilbakemelding', 'gi innspill'],
    },
    {
      id: 'cmd-innhold-kontakt',
      label: 'Kontaktmeldinger',
      href: adminHubRoutes.innhold.kontaktmeldinger,
      keywords: ['kontakt', 'e-post', 'henvendelse'],
    },
    {
      id: 'cmd-innhold-begreper',
      label: 'Begrepsliste',
      href: adminHubRoutes.innhold.begreper,
      keywords: ['glossary', 'tooltip', 'stortinget', 'forklaring'],
    },
    {
      id: 'cmd-innhold-sak-kandidater',
      label: 'Åpne terskelkandidater',
      href: adminHubRoutes.innhold.terskelKandidater,
      keywords: ['terskel', 'kandidat', 'terskelkandidater', 'avstemning', 'sak-avstemninger'],
    },
    {
      id: 'cmd-data-research',
      label: 'Åpne research',
      href: adminHubRoutes.data.research,
      keywords: ['signaler', 'oppfanget'],
    },
  ];
}