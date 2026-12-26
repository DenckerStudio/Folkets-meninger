import type { ComponentType } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Gavel,
  Inbox,
  Layers,
  LayoutDashboard,
  Lightbulb,
  Mail,
  Megaphone,
  ListChecks,
  Newspaper,
  PenLine,
  Radar,
  Scale,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import { CivicHeart } from '@/components/icons/civic';
import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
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

/** Toppnivå i sidemenyen (fem områder). */
export const adminHubSections: AdminHubNavSection[] = [
  {
    id: 'oversikt',
    label: 'Oversikt',
    items: [
      {
        id: 'oversikt',
        title: 'Oversikt',
        description: 'Driftsstatus, utkastkø og snarveier',
        href: adminHubRoutes.oversikt,
        icon: LayoutDashboard,
        status: 'active',
      },
      {
        id: 'statistikk',
        title: 'Statistikk',
        description: 'Plattformtall, trafikk, deling, feil og innebygde analyseverktøy',
        href: adminHubRoutes.statistikk,
        icon: BarChart3,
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
      {
        id: 'redaksjonsinnsikt',
        title: 'Hva lurer folk på?',
        description: 'Mest lest, søk og Formbricks — lag redaksjonelle utkast',
        href: adminHubRoutes.innsikt,
        icon: Sparkles,
        status: 'active',
      },
    ],
  },
  {
    id: 'godkjenning',
    label: 'Utkastkø',
    items: [
      {
        id: 'godkjenning',
        title: 'Utkastkø',
        description: 'Samlet kø, ukekalender og innboks for utkast',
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
        id: 'blogg-artikler',
        title: 'Artikler og utkast',
        description: 'Bloggutkast i publiseringsstudio',
        href: `${adminHubRoutes.innhold.publiseringsstudio}?fane=blogg`,
        icon: Newspaper,
        status: 'active',
      },
      {
        id: 'publiseringsstudio',
        title: 'Publiseringsstudio',
        description: 'Samlet utkast: blogg, SoMe, nyhetsbrev, Ord vs. handling og Om FM',
        href: adminHubRoutes.innhold.publiseringsstudio,
        icon: Megaphone,
        status: 'active',
      },
      {
        id: 'ord-vs-handling',
        title: 'Ord vs. handling',
        description: 'Løftesjekk — åpnes i publiseringsstudio',
        href: adminHubRoutes.innhold.ordVsHandling,
        icon: ArrowLeftRight,
        status: 'active',
      },
      {
        id: 'om-folkets-meninger',
        title: 'Om Folkets Meninger',
        description: 'Forslag og utkast — åpnes i publiseringsstudio',
        href: adminHubRoutes.innhold.omFolketsMeninger,
        icon: PenLine,
        status: 'active',
      },
      {
        id: 'innspill',
        title: 'Innspill',
        description: 'Meldinger fra «Gi innspill» på nettsiden',
        href: adminHubRoutes.innhold.innspill,
        icon: Inbox,
        status: 'active',
        badgeCountKey: 'site_feedback_ny',
      },
      {
        id: 'kontaktmeldinger',
        title: 'Kontaktmeldinger',
        description: 'Meldinger fra Kontakt oss i dashbordet',
        href: adminHubRoutes.innhold.kontaktmeldinger,
        icon: Mail,
        status: 'active',
        badgeCountKey: 'contact_messages_ny',
      },
      {
        id: 'begrepsliste',
        title: 'Begrepsliste',
        description: 'Forklaringer på sentrale stortings- og politikkord',
        href: adminHubRoutes.innhold.begreper,
        icon: BookOpen,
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
        title: 'Stemme+',
        description: 'Manuell tildeling av støttemedlemskap',
        href: adminHubRoutes.brukere.stemmePlus,
        icon: CivicHeart,
        status: 'active',
      },
    ],
  },
  {
    id: 'drift',
    label: 'Drift',
    items: [
      {
        id: 'verktoy',
        title: 'Drift & verktøy',
        description: 'Overvåkning, logger og andre selvhostede verktøy',
        href: adminHubRoutes.drift.verktoy,
        icon: Wrench,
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

/** Flatt liste for kommandomeny og bakoverkompatible tester. */
export const adminNavItems: AdminNavItem[] = adminHubSections.flatMap((section) => section.items);

export const adminHubNavItem: AdminNavItem = adminHubSections[0]!.items[0]!;

export function isAdminPath(pathname: string): boolean {
  return pathname === routes.admin || pathname.startsWith(`${routes.admin}/`);
}

/** Tittel i topplinjen ut fra aktiv admin-rute (lengste treff). */
export function resolveAdminHeaderTitle(pathname: string): string {
  const path = pathname.replace(/\/$/, '') || '/';
  let best: { href: string; title: string } | null = null;

  for (const section of adminHubSections) {
    for (const item of section.items) {
      if (!item.href || item.status !== 'active') continue;
      const href = item.href.replace(/\/$/, '');
      if (path !== href && !path.startsWith(`${href}/`)) continue;
      if (!best || href.length > best.href.length) {
        best = { href, title: item.title };
      }
    }
  }

  if (best) return best.title;
  if (path.startsWith(routes.admin)) return 'Oversikt';
  return 'Admin-hub';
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
      id: 'cmd-redaksjonsinnsikt',
      label: 'Åpne Hva lurer folk på?',
      href: adminHubRoutes.innsikt,
      keywords: ['innsikt', 'søk', 'formbricks', 'trafikk', 'utkast'],
    },
    {
      id: 'cmd-redaksjonspult',
      label: 'Åpne utkastkøen',
      href: adminHubRoutes.godkjenning,
      keywords: ['redaksjon', 'redaksjonspult', 'kø', 'kalender', 'faktakvittering', 'godkjenning'],
    },
    {
      id: 'cmd-redaksjonell-kalender',
      label: 'Redaksjonell kalender',
      href: adminHubRoutes.kalender,
      keywords: ['blogg', 'nyhetsbrev', 'postiz', 'listmonk', 'planlagt', 'publiseringsplan'],
    },
    {
      id: 'cmd-godkjenning-system',
      label: 'Godkjenn systemutkast',
      href: godkjenningHref('systemutkast'),
      keywords: ['reels', 'system'],
    },
    {
      id: 'cmd-innhold-blogg-artikler',
      label: 'Bloggutkast i publiseringsstudio',
      href: `${adminHubRoutes.innhold.publiseringsstudio}?fane=blogg`,
      keywords: ['artikler', 'blogg', 'redaksjon'],
    },
    {
      id: 'cmd-innhold-publiseringsstudio',
      label: 'Åpne publiseringsstudio',
      href: adminHubRoutes.innhold.publiseringsstudio,
      keywords: ['some', 'nyhetsbrev', 'postiz', 'listmonk', 'sosiale medier'],
    },
    {
      id: 'cmd-innhold-ord-vs-handling',
      label: 'Ord vs. handling — løftesjekk',
      href: adminHubRoutes.innhold.ordVsHandling,
      keywords: ['løfte', 'faktakvittering', 'storting', 'hindsight', 'stemte mot'],
    },
    {
      id: 'cmd-innhold-om-fm',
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
      id: 'cmd-data-research',
      label: 'Åpne research',
      href: adminHubRoutes.data.research,
      keywords: ['signaler', 'oppfanget'],
    },
  ];
}