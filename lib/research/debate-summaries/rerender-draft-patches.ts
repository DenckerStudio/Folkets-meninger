import type { BuiltDebateSummaryDrafts } from '@/lib/research/debate-summaries/build-drafts';
import type { DebateSummaryDraftKind } from '@/lib/admin/research/debate-summary-drafts';

export type DebateDraftRerenderPatch = {
  title: string;
  body_md: string;
  excerpt?: string;
  opinion_stance?: string | null;
  opinion_points?: BuiltDebateSummaryDrafts['folketsMeningLegacy']['opinion_points'];
};

export function buildDebateDraftRerenderPatch(
  draftKind: DebateSummaryDraftKind | string,
  built: BuiltDebateSummaryDrafts,
): DebateDraftRerenderPatch | null {
  switch (draftKind) {
    case 'blog':
      return {
        title: built.blog.title,
        excerpt: built.blog.excerpt,
        body_md: built.blog.body_md,
      };
    case 'folkets_mening':
      return {
        title: built.folketsMeningLegacy.title,
        body_md: built.folketsMeningLegacy.body_md,
        opinion_stance: null,
        opinion_points: built.folketsMeningLegacy.opinion_points,
      };
    case 'folkets_mening_for':
      return {
        title: built.folketsMeningFor.title,
        body_md: built.folketsMeningFor.body,
        opinion_stance: built.folketsMeningFor.stance,
        opinion_points: built.folketsMeningFor.points,
      };
    case 'folkets_mening_imot':
      return {
        title: built.folketsMeningImot.title,
        body_md: built.folketsMeningImot.body,
        opinion_stance: built.folketsMeningImot.stance,
        opinion_points: built.folketsMeningImot.points,
      };
    case 'sak_kobling':
      return null;
    default:
      return null;
  }
}