import type { SakTitleDisplay } from '@/lib/sak/sak-title-display';
import type { PublishedIssueTranslation, SakSprak } from '@/lib/issue-translations/types';

export type SakSprakAlternate = {
  sprak: SakSprak;
  label: string;
};

export type SakSprakView = SakTitleDisplay & {
  activeSprak: SakSprak;
  showMachineTranslatedLabel: boolean;
  alternate: SakSprakAlternate | null;
};

export type ResolveSakSprakViewInput = {
  requestedSprak: SakSprak | null;
  publishedNb: PublishedIssueTranslation | null;
  publishedNn: PublishedIssueTranslation | null;
  originalTitleDisplay: SakTitleDisplay;
};

function translationHeading(row: PublishedIssueTranslation | null): string | null {
  const title = row?.title?.trim();
  return title || null;
}

/** Publisert nb-rad betyr at Stortinget-originalen er nynorsk. */
export function originalIssueIsNynorsk(publishedNb: PublishedIssueTranslation | null): boolean {
  return publishedNb !== null;
}

export function resolveSakSprakView(input: ResolveSakSprakViewInput): SakSprakView {
  const { requestedSprak, publishedNb, publishedNn, originalTitleDisplay } = input;
  const nnOriginal = originalIssueIsNynorsk(publishedNb);

  if (requestedSprak === 'nn') {
    if (nnOriginal) {
      return {
        ...originalTitleDisplay,
        activeSprak: 'nn',
        showMachineTranslatedLabel: false,
        alternate: {
          sprak: 'nb',
          label: 'Les på bokmål (maskinoversatt)',
        },
      };
    }

    const nnHeading = translationHeading(publishedNn);
    if (nnHeading) {
      return {
        heading: nnHeading,
        officialTitle: originalTitleDisplay.officialTitle,
        activeSprak: 'nn',
        showMachineTranslatedLabel: true,
        alternate: {
          sprak: 'nb',
          label: 'Les på bokmål',
        },
      };
    }

    return {
      ...originalTitleDisplay,
      activeSprak: 'nb',
      showMachineTranslatedLabel: false,
      alternate: null,
    };
  }

  if (nnOriginal) {
    const nbHeading = translationHeading(publishedNb);
    return {
      heading: nbHeading ?? originalTitleDisplay.heading,
      officialTitle: originalTitleDisplay.officialTitle,
      activeSprak: 'nb',
      showMachineTranslatedLabel: Boolean(nbHeading),
      alternate: {
        sprak: 'nn',
        label: 'Se originalen (nynorsk)',
      },
    };
  }

  const canShowNn = translationHeading(publishedNn) !== null;
  return {
    ...originalTitleDisplay,
    activeSprak: 'nb',
    showMachineTranslatedLabel: false,
    alternate: canShowNn
      ? {
          sprak: 'nn',
          label: 'Les på nynorsk (maskinoversatt)',
        }
      : null,
  };
}