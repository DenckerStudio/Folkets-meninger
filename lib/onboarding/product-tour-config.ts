import { isAiChatEnabledPublic } from '@/lib/product/flags';
import { routes } from '@/lib/routes';
import type { SignupUsagePurpose } from '@/lib/onboarding/signup-profile-config';
import { PRODUCT_TOUR_QUERY } from '@/lib/onboarding/tour-constants';

export type ProductTourPlacement = 'right' | 'left' | 'bottom' | 'top';

export type ProductTourStepId =
  | 'forside'
  | 'saker'
  | 'sak-innhold'
  | 'avstemninger'
  | 'meninger'
  | 'sok'
  | 'politikere'
  | 'blogg'
  | 'varsler'
  | 'profil'
  | 'stemme';

export type ProductTourStep = {
  id: ProductTourStepId;
  title: string;
  body: string;
  selector: string;
  placement: ProductTourPlacement;
  /** Dashboard path to open before highlighting. */
  pathname: string;
  /** Skip step quietly when target is missing. */
  optional?: boolean;
  /** When user selected matching purposes, show these steps earlier (never hidden). */
  emphasizeForPurposes?: SignupUsagePurpose[];
  /** Visible targets on small screens (header / page), not the sidebar drawer. */
  mobileSelector?: string;
  /** Desktop/sidebar: open nav drawer before measure. Ignored on mobile. */
  openNavOnDesktop?: boolean;
};

export const PRODUCT_TOUR_STEPS: readonly ProductTourStep[] = [
  {
    id: 'forside',
    title: 'Forside og oversikt',
    body: 'Folkets Meninger er startsiden i appen. Her ser du det meste på ett sted.',
    selector: '[data-tour="forside"]',
    placement: 'right',
    pathname: routes.folketsMeninger,
    openNavOnDesktop: true,
    mobileSelector: '[data-tour="meninger"]',
  },
  {
    id: 'saker',
    title: 'Saker fra Stortinget',
    body: 'Under Saker finner du lovforslag og representantforslag. Åpne en sak for sammendrag og argumenter.',
    selector: '[data-tour="saker"]',
    placement: 'right',
    pathname: routes.saker,
    openNavOnDesktop: true,
    mobileSelector: '[data-tour-mobile="saker"]',
  },
  {
    id: 'sak-innhold',
    title: 'Sammendrag og argumenter',
    body: 'Inne i en sak får du kort sammendrag og argumenter for og mot — før du tar stilling.',
    selector: '[data-tour="sak-innhold"]',
    placement: 'bottom',
    pathname: routes.saker,
    openNavOnDesktop: false,
    optional: true,
    emphasizeForPurposes: ['read_cases'],
    mobileSelector: '[data-tour="sak-innhold"]',
  },
  {
    id: 'avstemninger',
    title: 'Avstemninger',
    body: 'Her ser du folkets avstemninger. Stem Ja, Nei eller Blank — og følg resultatene.',
    selector: '[data-tour="avstemninger"]',
    placement: 'right',
    pathname: routes.avstemninger,
    openNavOnDesktop: true,
    mobileSelector: '[data-tour-mobile="avstemninger"]',
    emphasizeForPurposes: ['vote'],
  },
  {
    id: 'meninger',
    title: 'Dele egen mening',
    body: 'Under Folkets Meninger kan du lese andres innlegg og dele din egen mening når du vil.',
    selector: '[data-tour="meninger"]',
    placement: 'top',
    pathname: routes.folketsMeninger,
    openNavOnDesktop: true,
    mobileSelector: '[data-tour="meninger"]',
    emphasizeForPurposes: ['share_opinion'],
  },
  {
    id: 'sok',
    title: 'Søk',
    body: 'Søk på tvers av saker, voteringer og mer. På PC kan du også bruke ⌘K.',
    selector: '[data-tour="sok"]',
    placement: 'bottom',
    pathname: routes.tverrsok,
    openNavOnDesktop: true,
    mobileSelector: '[data-tour-mobile="sok"]',
  },
  {
    id: 'politikere',
    title: 'Stortinget og voteringer',
    body: 'Politikere viser representanter, voteringer og hva partiene har stemt.',
    selector: '[data-tour="politikere"]',
    placement: 'right',
    pathname: routes.politikere,
    openNavOnDesktop: true,
    mobileSelector: '[data-tour-mobile="politikere"]',
    emphasizeForPurposes: ['follow_stortinget'],
  },
  {
    id: 'blogg',
    title: 'Blogg',
    body: 'Følg med på analyser og oppdateringer fra redaksjonen i bloggen.',
    selector: '[data-tour="blogg"]',
    placement: 'right',
    pathname: routes.blogg,
    openNavOnDesktop: true,
    mobileSelector: '[data-tour-mobile="blogg"]',
  },
  {
    id: 'varsler',
    title: 'Varsler',
    body: 'Bjella samler varsler om temaene og sakene du følger.',
    selector: '[data-tour="varsler"]',
    placement: 'bottom',
    pathname: routes.saker,
    openNavOnDesktop: false,
    mobileSelector: '[data-tour="varsler"]',
  },
  {
    id: 'profil',
    title: 'Min side og personvern',
    body: 'Under Min side styrer du profil, varsler, personvern og kan starte omvisningen på nytt.',
    selector: '[data-tour="profil"], [data-tour-mobile="profil"]',
    placement: 'top',
    pathname: `${routes.minSide}/innstillinger`,
    openNavOnDesktop: true,
    mobileSelector: '[data-tour-mobile="profil"]',
  },
  {
    id: 'stemme',
    title: 'Stemme+ chat',
    body: 'Den glødende knappen åpner Stemme+-chatten med kilder — med din egen nøkkel.',
    selector: '[data-chat-orb]',
    placement: 'left',
    pathname: routes.saker,
    openNavOnDesktop: false,
  },
] as const;

function withTourQuery(pathname: string): string {
  const sep = pathname.includes('?') ? '&' : '?';
  return `${pathname}${sep}${PRODUCT_TOUR_QUERY}=1`;
}

export function productTourPathForStep(step: ProductTourStep): string {
  return withTourQuery(step.pathname);
}

export function visibleProductTourSteps(
  purposes: SignupUsagePurpose[] = [],
): readonly ProductTourStep[] {
  let steps = PRODUCT_TOUR_STEPS.filter((step) => {
    if (step.id === 'stemme' && !isAiChatEnabledPublic()) return false;
    return true;
  });

  if (purposes.length > 0) {
    const emphasized = steps.filter(
      (s) => s.emphasizeForPurposes?.some((p) => purposes.includes(p)),
    );
    const rest = steps.filter(
      (s) => !s.emphasizeForPurposes?.some((p) => purposes.includes(p)),
    );
    steps = [...emphasized, ...rest];
  }

  return steps;
}

export function productTourSelectorForStep(
  step: ProductTourStep,
  isMobile: boolean,
  pathname: string,
): string {
  if (isMobile && step.mobileSelector) return step.mobileSelector;
  if (
    step.id === 'blogg' &&
    (pathname === routes.blogg || pathname.startsWith(`${routes.blogg}/`))
  ) {
    return '[data-tour="blogg"], [data-tour-mobile="blogg"]';
  }
  return step.selector;
}