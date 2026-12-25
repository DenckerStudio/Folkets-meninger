'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { ClipboardCheck } from 'lucide-react';
import { AiSummaryReview } from '@/components/admin/ai-summary-review';
import { BlogDraftReview } from '@/components/admin/blog-draft-review';
import { IssueContentDraftReview } from '@/components/admin/issue-content-draft-review';
import { IssueTranslationReview } from '@/components/admin/issue-translation-review';
import { ReelDraftReview } from '@/components/admin/reel-draft-review';
import { EditorialQueueSection } from '@/components/admin/editorial-queue-section';
import { FilterTokenBar } from '@/components/ui/filter-token-bar';
import {
  ABOUT_BLOG_INBOX_CATEGORY_SLUG,
  godkjenningHref,
  parseGodkjenningType,
  type GodkjenningInboxType,
} from '@/lib/admin/hub-routes';
import { AdminInnspillForslagPanel } from '@/components/admin/admin-innspill-forslag-panel';
import { AboutBlogPendingPanel } from '@/components/admin/about-blog-pending-panel';
import {
  GODKJENNING_QUEUE_FILTER_OPTIONS,
  godkjenningTypeUsesEditorialQueue,
  godkjenningTypeUsesReviewPanel,
  mapGodkjenningTypeToEditorialQueue,
} from '@/lib/admin/godkjenning/inbox-mapping';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

const aboutBlogPublicCategoryHref = `${routes.blogg}/tema/${ABOUT_BLOG_INBOX_CATEGORY_SLUG}`;

function GodkjenningReviewPanel({ type }: { type: GodkjenningInboxType }) {
  switch (type) {
    case 'systemutkast':
      return <ReelDraftReview />;
    case 'blogginnlegg':
      return <BlogDraftReview excludeCategorySlug={ABOUT_BLOG_INBOX_CATEGORY_SLUG} />;
    case 'om-folkets-meninger':
      return <AboutBlogPendingPanel publicCategoryHref={aboutBlogPublicCategoryHref} />;
    case 'sammendrag':
      return <AiSummaryReview />;
    case 'sak-utkast':
      return <IssueContentDraftReview />;
    case 'oversettelser':
      return <IssueTranslationReview />;
    case 'innspill-forslag':
      return <AdminInnspillForslagPanel />;
    case 'debattutkast':
    case 'avstemningsutkast':
    case 'alle':
      return null;
    default: {
      const unreachable: never = type;
      return unreachable;
    }
  }
}

function editorialQueueTypeFilter(type: GodkjenningInboxType): string {
  const mapped = mapGodkjenningTypeToEditorialQueue(type);
  if (!mapped || mapped.length !== 1) return 'alle';
  return mapped[0] ?? 'alle';
}

export default function AdminGodkjenningClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const type = parseGodkjenningType(searchParams.get('type'));
  const visning = searchParams.get('visning') === 'innboks' ? 'innboks' : 'koe';

  const setType = (next: GodkjenningInboxType) => {
    const extra: Record<string, string> = {};
    const pollId = searchParams.get('pollId')?.trim();
    if (pollId && next === 'systemutkast') extra.pollId = pollId;
    router.replace(godkjenningHref(next, extra), { scroll: false });
  };

  const showQueue =
    godkjenningTypeUsesEditorialQueue(type) &&
    (visning === 'koe' || !godkjenningTypeUsesReviewPanel(type));
  const showPanel =
    godkjenningTypeUsesReviewPanel(type) ||
    ((type === 'blogginnlegg' || type === 'om-folkets-meninger') && visning === 'innboks');

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-foreground sm:text-2xl">
          <ClipboardCheck className="h-6 w-6 shrink-0 text-brand" aria-hidden />
          Utkastkø
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Samlet kø for redaksjonelle utkast og innboks for sammendrag, oversettelser og andre typer
          som trenger manuell vurdering.
        </p>
      </div>
      <FilterTokenBar
        aria-label="Filtrer utkastkø etter type"
        className={cn('max-w-full')}
        tokens={[
          {
            id: 'type',
            label: 'Type',
            value: type,
            options: GODKJENNING_QUEUE_FILTER_OPTIONS.map((row) => ({
              value: row.value,
              label: row.label,
            })),
            onChange: (value) => setType(parseGodkjenningType(value)),
          },
        ]}
      />

      {godkjenningTypeUsesEditorialQueue(type) && godkjenningTypeUsesReviewPanel(type) === false ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              router.replace(
                godkjenningHref(type, { visning: 'koe' }),
                { scroll: false },
              )
            }
            className={cn(
              'min-h-11 rounded-xl border px-4 py-2 text-sm font-medium',
              visning === 'koe'
                ? 'border-brand bg-brand/10 text-brand'
                : 'border-border bg-card text-foreground hover:bg-muted/40',
            )}
          >
            Kø og kalender
          </button>
          {(type === 'blogginnlegg' || type === 'om-folkets-meninger') && (
            <button
              type="button"
              onClick={() =>
                router.replace(
                  godkjenningHref(type, { visning: 'innboks' }),
                  { scroll: false },
                )
              }
              className={cn(
                'min-h-11 rounded-xl border px-4 py-2 text-sm font-medium',
                visning === 'innboks'
                  ? 'border-brand bg-brand/10 text-brand'
                  : 'border-border bg-card text-foreground hover:bg-muted/40',
              )}
            >
              Behandle i innboks
            </button>
          )}
        </div>
      ) : null}

      {showQueue ? (
        <EditorialQueueSection
          typeFilter={editorialQueueTypeFilter(type)}
          hideTypeFilter
        />
      ) : null}

      {showPanel ? <GodkjenningReviewPanel type={type} /> : null}
    </div>
  );
}