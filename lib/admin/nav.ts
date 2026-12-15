import type { ComponentType } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Gavel,
  Inbox,
  Layers,
  Columns3,
  LayoutDashboard,
  Lightbulb,
  ListChecks,
  PenLine,
  Radar,
  Scale,
  Users,
} from 'lucide-react';
import { CivicHeart } from '@/components/icons/civic';
import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import { routes } from '@/lib/routes';

/** Ekstern Vikunja-instans for admin-oppgaver. */
export const ADMIN_OPPGAVER_VIKUNJA_URL = 'https://oppgaver.heyklever.app';

/** Tilgjengelighets-etikett for lenker som åpner Vikunja i ny fane. */
export const ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL = 'Oppgaver i Vikunja (åpnes i ny fane)';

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

/** Toppnivå i sidemenyen (fem områder + ekstern oppgavelenke). */
export const adminHubSections: AdminHubNavSection[] = [
  {
    id: 'oversikt',
    label: 'Oversikt',
    items: [
      {
        id: 'oversikt',
        title: 'Oversikt',
        description: 'Nøkkeltall, trender og snarveier',
        href: adminHubRoutes.oversikt,
        icon: LayoutDashboard,
        status: 'active',
      },
    ],
  },
  {
    id: 'godkjenning',
    label: 'Til godkjenning',
    items: [
      {
        id: 'godkjenning',
        title: 'Til godkjenning',
        description: 'Felles innboks for utkast og forslag',
        href: adminHubRoutes.godkjenning,
        icon: ClipboardCheck,
        status: 'active',
        badgeCountKey: 'godkjenning_pending',
      },
    ],
  },
  {
    id: 'innhold',
    label: 'Innhold',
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
        id: 'terskel-kandidater',
        title: 'Terskelkandidater',
        description: 'Temaer som nærmer seg regelen for ny avstemning',
        href: adminHubRoutes.innhold.terskelKandidater,
        icon: Scale,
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
        id: 'blogg',
        title: 'Blogg',
        description: 'Om Folkets Meninger og blogginnhold',
        href: adminHubRoutes.innhold.blogg,
        icon: PenLine,
        status: 'active',
      },
      {
        id: 'innspill',
        title: 'Innspill',
        description: 'Meldinger fra kontaktskjemaet',
        href: adminHubRoutes.innhold.innspill,
        icon: Inbox,
        status: 'active',
        badgeCountKey: 'site_feedback_ny',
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
        title: 'Stemme+',
        description: 'Manuell tildeling av støttemedlemskap',
        href: adminHubRoutes.brukere.stemmePlus,
        icon: CivicHeart,
        status: 'active',
      },
    ],
  },
  {
    id: 'data',
    label: 'Data og AI',
    items: [
      {
        id: 'research',
        title: 'Research',
        description: 'Saker og aksjoner vi har fanget opp',
        href: adminHubRoutes.data.research,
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
      {
        id: 'kilder',
        title: 'Kilder',
        description: 'Dokumenter, tekstbiter og oppfangede kilder',
        href: adminHubRoutes.data.kilder,
        icon: BookOpen,
        status: 'active',
      },
      {
        id: 'embeddings',
        title: 'Embeddings',
        description: 'Dekning og kø for tekstvektorer',
        href: adminHubRoutes.data.embeddings,
        icon: Layers,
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

export const adminHubExternalNavItem: AdminNavItem = {
  id: 'oppgaver',
  title: 'Oppgaver',
  description: 'Åpnes i Vikunja',
  href: ADMIN_OPPGAVER_VIKUNJA_URL,
  external: true,
  externalAriaLabel: ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL,
  icon: Columns3,
  status: 'active',
};

/** Flatt liste for kommandomeny og bakoverkompatible tester. */
export const adminNavItems: AdminNavItem[] = adminHubSections.flatMap((section) => section.items);

export const adminHubNavItem: AdminNavItem = adminHubSections[0]!.items[0]!;

export function isAdminPath(pathname: string): boolean {
  return pathname === routes.admin || pathname.startsWith(`${routes.admin}/`);
}

export function adminNavIsActive(pathname: string, href: string): boolean {
  if (href === routes.admin) {
    return pathname === routes.admin;
  }
  if (href === adminHubRoutes.godkjenning) {
    return pathname === adminHubRoutes.godkjenning;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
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
      label: 'Gå til godkjenning',
      href: adminHubRoutes.godkjenning,
      keywords: ['vurder', 'innboks', 'utkast'],
    },
    {
      id: 'cmd-godkjenning-system',
      label: 'Godkjenn systemutkast',
      href: godkjenningHref('systemutkast'),
      keywords: ['reels', 'system'],
    },
    {
      id: 'cmd-innhold-blogg',
      label: 'Nytt bloggutkast',
      href: adminHubRoutes.innhold.blogg,
      keywords: ['om folkets meninger', 'blogg'],
    },
    {
      id: 'cmd-innhold-innspill',
      label: 'Innspill-innboks',
      href: adminHubRoutes.innhold.innspill,
      keywords: ['kontakt', 'tilbakemelding'],
    },
    {
      id: 'cmd-data-research',
      label: 'Åpne research',
      href: adminHubRoutes.data.research,
      keywords: ['signaler', 'oppfanget'],
    },
  ];
}