import type { SakOutcomeKind } from '@/lib/sak/sak-outcome';
import { SAK_OVERSIKT_RELATERT_ANCHOR_ID } from '@/lib/sak/sak-oversikt-related-toc';
import { routes } from '@/lib/routes';
import { sakPageTabHref } from '@/lib/sak/sak-page-tabs';

export const SAK_FOLK_VS_STORTINGET_ANCHOR_ID = 'sak-folk-vs-stortinget';

export type SakNextStepKind =
  | 'share'
  | 'explore'
  | 'discussion'
  | 'similar-section'
  | 'party-votes';

export type SakNextStepOptionalKind = Extract<
  SakNextStepKind,
  'similar-section' | 'party-votes'
>;

export type SakNextStepHints = {
  isDedicatedResearchSak: boolean;
  outcomeKind: SakOutcomeKind;
  hasPartyStances: boolean;
  similarPreview: ReadonlyArray<{ id: string; title: string }>;
};

export type SakNextStepAction =
  | { kind: 'share' }
  | { kind: 'explore'; href: string }
  | { kind: 'discussion'; href: string; label: string }
  | { kind: 'similar-section'; href: string; label: string }
  | { kind: 'similar-item'; href: string; title: string }
  | { kind: 'party-votes'; href: string; label: string };

/** Hvilke valgfrie neste steg som skal tilbys (deling og utforsk er alltid med). */
export function resolveOptionalSakNextSteps(hints: SakNextStepHints): SakNextStepOptionalKind[] {
  const optional: SakNextStepOptionalKind[] = [];

  if (!hints.isDedicatedResearchSak) {
    if (hints.similarPreview.length > 0) {
      optional.push('similar-section');
    }

    const decided = hints.outcomeKind === 'adopted' || hints.outcomeKind === 'rejected';
    if (decided && hints.hasPartyStances) {
      optional.push('party-votes');
    }
  }

  return optional;
}

export function buildSakNextStepActions(hints: SakNextStepHints, sakId: string): SakNextStepAction[] {
  const actions: SakNextStepAction[] = [
    { kind: 'share' },
    { kind: 'discussion', href: sakPageTabHref(routes.sak(sakId), 'diskusjon'), label: 'Les og diskuter saken' },
    { kind: 'explore', href: routes.saker },
  ];

  for (const kind of resolveOptionalSakNextSteps(hints)) {
    switch (kind) {
      case 'similar-section': {
        const href = `${routes.sak(sakId)}?fane=oversikt#${SAK_OVERSIKT_RELATERT_ANCHOR_ID}`;
        actions.push({ kind: 'similar-section', href, label: 'Se lignende saker' });
        for (const item of hints.similarPreview.slice(0, 3)) {
          actions.push({
            kind: 'similar-item',
            href: routes.sak(item.id),
            title: item.title,
          });
        }
        break;
      }
      case 'party-votes': {
        const href = `${routes.sak(sakId)}?fane=stortinget#${SAK_FOLK_VS_STORTINGET_ANCHOR_ID}`;
        actions.push({
          kind: 'party-votes',
          href,
          label: 'Slik stemte partiene',
        });
        break;
      }
      default: {
        const _exhaustive: never = kind;
        return _exhaustive;
      }
    }
  }

  return actions;
}

/** Sak er ferdig med kjent utfall (vedtatt eller ikke vedtatt). */
export function sakHasDecidedOutcome(outcomeKind: SakOutcomeKind): boolean {
  return outcomeKind === 'adopted' || outcomeKind === 'rejected';
}