'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { ClipboardCheck } from 'lucide-react';
import { AiSummaryReview } from '@/components/admin/ai-summary-review';
import { BlogDraftReview } from '@/components/admin/blog-draft-review';
import { IssueContentDraftReview } from '@/components/admin/issue-content-draft-review';
import { IssueTranslationReview } from '@/components/admin/issue-translation-review';
import { ReelDraftReview } from '@/components/admin/reel-draft-review';
import { FilterTokenBar } from '@/components/ui/filter-token-bar';
import {
  GODKJENNING_TYPE_LABELS,
  godkjenningHref,
  parseGodkjenningType,
  type GodkjenningInboxType,
} from '@/lib/admin/hub-routes';
import { AdminInnspillForslagPanel } from '@/components/admin/admin-innspill-forslag-panel';
import { AboutBlogPendingPanel } from '@/components/admin/about-blog-pending-panel';
import { ABOUT_BLOG_INBOX_CATEGORY_SLUG } from '@/lib/admin/hub-routes';
import { ABOUT_BLOG_CATEGORY_SLUG } from '@/lib/blog/about-blog';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

const aboutBlogPublicCategoryHref = `${routes.blogg}/tema/${ABOUT_BLOG_CATEGORY_SLUG}`;

const TYPE_OPTIONS: Array<{ value: GodkjenningInboxType; label: string }> = [
  { value: 'alle', label: 'Alle typer' },
  ...(
    Object.entries(GODKJENNING_TYPE_LABELS) as Array<
      [Exclude<GodkjenningInboxType, 'alle'>, string]
    >
  ).map(([value, label]) => ({ value, label })),
];

function GodkjenningPanel({ type }: { type: GodkjenningInboxType }) {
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
    case 'alle':
      return (
        <div className="space-y-10">
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">Systemutkast</h2>
            <ReelDraftReview />
          </section>
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">Blogginnlegg</h2>
            <BlogDraftReview excludeCategorySlug={ABOUT_BLOG_INBOX_CATEGORY_SLUG} />
          </section>
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">Om Folkets Meninger</h2>
            <AboutBlogPendingPanel publicCategoryHref={aboutBlogPublicCategoryHref} />
          </section>
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">Sammendrag</h2>
            <AiSummaryReview />
          </section>
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">Sak-utkast</h2>
            <IssueContentDraftReview />
          </section>
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">Oversettelser</h2>
            <IssueTranslationReview />
          </section>
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">Innspill-forslag</h2>
            <AdminInnspillForslagPanel />
          </section>
        </div>
      );
    default: {
      const unreachable: never = type;
      return unreachable;
    }
  }
}

export default function AdminGodkjenningClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const type = parseGodkjenningType(searchParams.get('type'));

  const setType = (next: GodkjenningInboxType) => {
    const extra: Record<string, string> = {};
    const pollId = searchParams.get('pollId')?.trim();
    if (pollId && next === 'systemutkast') extra.pollId = pollId;
    router.replace(godkjenningHref(next, extra), { scroll: false });
  };

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-foreground sm:text-2xl">
          <ClipboardCheck className="h-6 w-6 shrink-0 text-brand" aria-hidden />
          Til godkjenning
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Felles innboks for utkast og forslag som trenger en vurdering før publisering eller
          arkivering.
        </p>
      </div>
      <FilterTokenBar
        aria-label="Filtrer innboks etter type"
        className={cn('max-w-full')}
        tokens={[
          {
            id: 'type',
            label: 'Type',
            value: type,
            options: TYPE_OPTIONS.map((row) => ({ value: row.value, label: row.label })),
            onChange: (value) => setType(parseGodkjenningType(value)),
          },
        ]}
      />
      <GodkjenningPanel type={type} />
    </div>
  );
}