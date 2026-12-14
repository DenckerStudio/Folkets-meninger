import type { ComponentType } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  ClipboardCheck,
  Columns3,
  Gavel,
  Inbox,
  LayoutDashboard,
  Layers,
  Lightbulb,
  PenLine,
  Radar,
  Users,
} from 'lucide-react';
import { CivicBubble, CivicHeart } from '@/components/icons/civic';
import { routes } from '@/lib/routes';

/** Ekstern Vikunja-instans for admin-oppgaver. */
export const ADMIN_OPPGAVER_VIKUNJA_URL = 'https://oppgaver.heyklever.app';

/** Tilgjengelighets-etikett for lenker som åpner Vikunja i ny fane. */
export const ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL = 'Oppgaver i Vikunja (åpnes i ny fane)';

export type AdminNavItem = {
  id: string;
  title: string;
  description: string;
  /** Når satt: vis antall i navigasjonen (server-hentet). */
  badgeCountKey?: string;
  href?: string;
  /** Når satt: åpnes i ny fane med `rel="noopener noreferrer"`. */
  external?: boolean;
  /** Når `external`: tilgjengelig aria-label (inkl. hint om ny fane). */
  externalAriaLabel?: string;
  icon: ComponentType<{ className?: string }>;
  status: 'active' | 'coming';
};

export const adminNavItems: AdminNavItem[] = [
  {
    id: 'appens-fremtid',
    title: 'Appens fremtid',
    description: 'Forslag, endringslogg og veikart',
    href: routes.adminForslag,
    icon: Lightbulb,
    status: 'active',
  },
  {
    id: 'innspill',
    title: 'Innspill',
    description: 'Meldinger fra kontaktskjemaet',
    href: routes.adminInnspill,
    icon: Inbox,
    status: 'active',
    badgeCountKey: 'site_feedback_ny',
  },
  {
    id: 'research',
    title: 'Research',
    description: 'Saker og aksjoner vi har fanget opp, med kilder',
    href: routes.adminResearch,
    icon: Radar,
    status: 'active',
  },
  {
    id: 'kilder',
    title: 'Kilder',
    description: 'Dokumenter, tekstbiter og oppfangede kilder',
    href: routes.adminKilder,
    icon: BookOpen,
    status: 'active',
  },
  {
    id: 'embeddings',
    title: 'Embeddings',
    description: 'Dekning og kø for tekstvektorer',
    href: routes.adminEmbeddings,
    icon: Layers,
    status: 'active',
  },
  {
    id: 'reels',
    title: 'Systemutkast',
    description: 'Historikk og kø for avviklede system-Reels',
    href: routes.adminReels,
    icon: CivicBubble,
    status: 'active',
  },
  {
    id: 'vurder',
    title: 'Vurder',
    description: 'Systemutkast, blogginnlegg og sammendrag',
    href: routes.adminVurder,
    icon: ClipboardCheck,
    status: 'active',
  },
  {
    id: 'om-folkets-meninger',
    title: 'Om Folkets Meninger',
    description: 'Lag utkast om tjenesten',
    href: routes.adminBlogg,
    icon: PenLine,
    status: 'active',
  },
  {
    id: 'sak-avstemning',
    title: 'Sak-avstemninger',
    description: 'Opprett og rediger avstemninger på Stortingssaker',
    href: routes.adminSak,
    icon: Gavel,
    status: 'active',
  },
  {
    id: 'oppgaver',
    title: 'Oppgaver',
    description: 'Åpnes i Vikunja',
    href: ADMIN_OPPGAVER_VIKUNJA_URL,
    external: true,
    externalAriaLabel: ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL,
    icon: Columns3,
    status: 'active',
  },
  {
    id: 'statistikk',
    title: 'Statistikk',
    description: 'Anonyme stemmetall og CSV-eksport',
    href: routes.adminStats,
    icon: BarChart3,
    status: 'active',
  },
  {
    id: 'brukere',
    title: 'Brukere',
    description: 'Roller og tilganger for administratorer',
    href: routes.adminBrukere,
    icon: Users,
    status: 'active',
  },
  {
    id: 'stemme-plus',
    title: 'Stemme+',
    description: 'Manuell tildeling av støttemedlemskap',
    href: routes.adminStemmePlus,
    icon: CivicHeart,
    status: 'active',
  },
  {
    id: 'varsler',
    title: 'Varsler',
    description: 'Utsendelser og varsling til brukere',
    icon: Bell,
    status: 'coming',
  },
];

export const adminHubNavItem: AdminNavItem = {
  id: 'oversikt',
  title: 'Oversikt',
  description: 'Admin-hub og verktøy',
  href: routes.admin,
  icon: LayoutDashboard,
  status: 'active',
};

export function isAdminPath(pathname: string): boolean {
  return pathname === routes.admin || pathname.startsWith(`${routes.admin}/`);
}

export function adminNavIsActive(pathname: string, href: string): boolean {
  if (href === routes.admin) {
    return pathname === routes.admin;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
