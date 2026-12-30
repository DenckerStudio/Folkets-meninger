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
  /** Open the dashboard nav drawer before highlighting (mobile). */
  openNav: boolean;
  /** Skip step quietly when target is missing. */
  optional?: boolean;
  /** When set, hide unless user selected this purpose. */
  emphasizeForPurposes?: SignupUsagePurpose[];
};

export const PRODUCT_TOUR_STEPS: readonly ProductTourStep[] = [
  {
    id: 'forside',
    title: 'Forside og oversikt',
    body: '«Folkets meninger» er startsiden i appen. Her ser du det meste på ett sted.',
    selector: '[data-tour="forside"]',
    placement: 'right',
    pathname: routes.folketsMeninger,
    openNav: true,
  },
  {
    id: 'saker',
    title: 'Saker fra Stortinget',
    body: 'Under Saker finner du lovforslag og representantforslag. Åpne en sak for sammendrag og argumenter.',
    selector: '[data-tour="saker"]',
    placement: 'right',
    pathname: routes.saker,
    openNav: true,
  },
  {
    id: 'sak-innhold',
    title: 'Sammendrag og argumenter',
    body: 'Inne i en sak får du kort sammendrag og argumenter for og mot — før du tar stilling.',
    selector: '[data-tour="sak-innhold"]',
    placement: 'bottom',
    pathname: routes.saker,
    openNav: false,
    optional: true,
    emphasizeForPurposes: ['read_cases'],
  },
  {
    id: 'avstemninger',
    title: 'Avstemninger',
    body: 'Her ser du folkets avstemninger. Stem Ja, Nei eller Blank — og følg resultatene.',
    selector: '[data-tour="avstemninger"]',
    placement: 'right',
    pathname: routes.avstemninger,
    openNav: true,
    emphasizeForPurposes: ['vote'],
  },
  {
    id: 'meninger',
    title: 'Dele egen mening',
    body: 'Under Folkets meninger kan du lese andres innlegg og dele din egen mening når du vil.',
    selector: '[data-tour="meninger"]',
    placement: 'right',
    pathname: routes.folketsMeninger,
    openNav: true,
    emphasizeForPurposes: ['share_opinion'],
  },
  {
    id: 'sok',
    title: 'Søk',
    body: 'Søk på tvers av saker, voteringer og mer — eller trykk ⌘K på desktop.',
    selector: '[data-tour="sok"]',
    placement: 'bottom',
    pathname: routes.saker,
    openNav: true,
  },
  {
    id: 'politikere',
    title: 'Stortinget og voteringer',
    body: 'Politikere viser representanter, voteringer og hva partiene har stemt.',
    selector: '[data-tour="politikere"]',
    placement: 'right',
    pathname: routes.politikere,
    openNav: true,
    emphasizeForPurposes: ['follow_stortinget'],
  },
  {
    id: 'blogg',
    title: 'Blogg',
    body: 'Følg med på analyser og oppdateringer fra redaksjonen i bloggen.',
    selector: '[data-tour="blogg"]',
    placement: 'right',
    pathname: routes.saker,
    openNav: true,
  },
  {
    id: 'varsler',
    title: 'Varsler',
    body: 'Bjella samler varsler om temaene og sakene du følger.',
    selector: '[data-tour="varsler"]',
    placement: 'bottom',
    pathname: routes.saker,
    openNav: false,
  },
  {
    id: 'profil',
    title: 'Min side og personvern',
    body: 'Under Min side styrer du profil, varsler, personvern og kan starte omvisningen på nytt.',
    selector: '[data-tour="profil"]',
    placement: 'right',
    pathname: routes.saker,
    openNav: true,
  },
  {
    id: 'stemme',
    title: 'Stemme+ chat',
    body: 'Den glødende knappen åpner Stemme+-chatten med kilder — med din egen nøkkel.',
    selector: '[data-chat-orb]',
    placement: 'left',
    pathname: routes.saker,
    openNav: false,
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
    if (!step.emphasizeForPurposes?.length) return true;
    if (!purposes.length) return true;
    return step.emphasizeForPurposes.some((p) => purposes.includes(p));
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