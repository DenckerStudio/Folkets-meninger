import type { PostUpdateMatchEvidence } from '@/lib/blog/post-update-link-context';
import type { PostUpdateEventVerifyEvidence } from '@/lib/blog/post-update-event-verify';
import { truncateFactReceiptForCms } from '@/lib/blog/post-update-validate';

export type BlogPostUpdateMatchReceipt =
  | PostUpdateMatchEvidence
  | {
      certainty: 'mismatch' | 'uncertain';
      reason: string;
      postSlug: string;
      kind: string;
    };

export type BlogPostUpdateInternalFactReceipt = {
  version: 1;
  summary: string;
  matchEvidence: BlogPostUpdateMatchReceipt;
  eventVerifyEvidence?: PostUpdateEventVerifyEvidence | null;
  sourcesUsed: Array<{ label: string; url: string }>;
  verifiedNumbers: string[];
  verifiedDates: string[];
  missingCounterpart: string | null;
  validation: { autoPublish: boolean; reasons: string[] };
};

export function buildBlogPostUpdateFactReceipt(args: {
  matchEvidence: BlogPostUpdateMatchReceipt;
  eventVerifyEvidence?: PostUpdateEventVerifyEvidence | null;
  sources: Array<{ label: string; url: string }>;
  verifiedNumbers: string[];
  verifiedDates: string[];
  autoPublish: boolean;
  validationReasons: string[];
  missingCounterpart?: string | null;
}): BlogPostUpdateInternalFactReceipt {
  return {
    version: 1,
    summary: args.autoPublish
      ? 'Auto-publisert etter server-side fakta- og koblingssjekk.'
      : 'Lagret som utkast — auto-publisering feilet sjekkene.',
    matchEvidence: args.matchEvidence,
    eventVerifyEvidence: args.eventVerifyEvidence ?? null,
    sourcesUsed: args.sources,
    verifiedNumbers: args.verifiedNumbers,
    verifiedDates: args.verifiedDates,
    missingCounterpart: args.missingCounterpart?.trim() || null,
    validation: {
      autoPublish: args.autoPublish,
      reasons: args.validationReasons,
    },
  };
}

export function factReceiptToCmsString(receipt: BlogPostUpdateInternalFactReceipt): string {
  return truncateFactReceiptForCms(JSON.stringify(receipt));
}