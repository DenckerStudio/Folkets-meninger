import { SAK_STANCE_SECTION_ANCHOR_ID, sakStanceSectionHeadingId } from '@/lib/sak/anchors';

export type SakStanceScrollTarget = {
  scrollIntoView?: (options?: ScrollIntoViewOptions) => void;
  focus?: (options?: { preventScroll?: boolean }) => void;
};

export type SakStanceScrollDocument = {
  getElementById: (id: string) => SakStanceScrollTarget | null;
};

export function scrollToSakStanceSection(
  doc: SakStanceScrollDocument,
  options: { prefersReducedMotion: boolean },
): boolean {
  const heading = doc.getElementById(sakStanceSectionHeadingId());
  const section = doc.getElementById(SAK_STANCE_SECTION_ANCHOR_ID);
  const scrollTarget = section ?? heading;
  if (!scrollTarget || typeof scrollTarget.scrollIntoView !== 'function') {
    return false;
  }

  scrollTarget.scrollIntoView({
    behavior: options.prefersReducedMotion ? 'auto' : 'smooth',
    block: 'start',
  });

  if (heading && typeof heading.focus === 'function') {
    heading.focus({ preventScroll: true });
  }

  return true;
}