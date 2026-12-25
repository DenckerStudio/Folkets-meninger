import { factReceiptToCmsString } from '@/lib/admin/ord-vs-handling/fact-receipt';
import { buildOrdVsHandlingArticleMarkdown } from '@/lib/admin/ord-vs-handling/markdown-export';
import type { OrdVsHandlingInternalFactReceipt } from '@/lib/admin/ord-vs-handling/fact-receipt';
import type { OrdVsHandlingFormPayload } from '@/lib/admin/ord-vs-handling/types';
import { normalizeBlogSlug, isValidBlogSlug } from '@/lib/blog/slug';
import { createBlogDraft } from '@/lib/blog/service';
import { isCmsConfigured } from '@/lib/cms/payload-client';

export type OrdVsHandlingCmsExportResult =
  | {
      ok: true;
      id: string;
      slug: string;
      created: boolean;
      adminUrl: string;
      markdown: string;
      factReceiptJson: string;
    }
  | { ok: false; status: number; error: string; markdown?: string; factReceiptJson?: string };

function excerptFromSummary(summary: string): string {
  const oneLine = summary.replace(/\s+/g, ' ').trim();
  if (oneLine.length <= 220) return oneLine;
  return `${oneLine.slice(0, 217).trimEnd()}…`;
}

function slugFromTitle(title: string): string {
  const base = normalizeBlogSlug(title);
  if (isValidBlogSlug(base)) return base;
  const fallback = normalizeBlogSlug(`ord-vs-handling-${Date.now()}`);
  return isValidBlogSlug(fallback) ? fallback : 'ord-vs-handling-utkast';
}

export async function exportOrdVsHandlingToCmsDraft(input: {
  form: OrdVsHandlingFormPayload;
  factReceipt: OrdVsHandlingInternalFactReceipt;
}): Promise<OrdVsHandlingCmsExportResult> {
  const markdown = buildOrdVsHandlingArticleMarkdown(input.form);
  const factReceiptJson = factReceiptToCmsString(input.factReceipt);

  if (!isCmsConfigured()) {
    return {
      ok: false,
      status: 503,
      error: 'CMS er ikke konfigurert — bruk kopierbar Markdown og JSON nedenfor.',
      markdown,
      factReceiptJson,
    };
  }

  const slug = slugFromTitle(input.form.workingTitle);
  const created = await createBlogDraft({
    slug,
    title: input.form.workingTitle,
    excerpt: excerptFromSummary(input.form.statement.summary),
    body_md: markdown,
    category: 'forklart',
    review_note:
      'Ord vs. handling — utkast fra fm-admin (aldri auto-publisert). Intern faktakvittering ligger i review.factReceipt.',
    fact_receipt: factReceiptJson,
    related_sak_ids: [input.form.stortingetVote.issueId],
    source_event: 'ord_vs_handling_admin',
    tags: ['ord-vs-handling'],
    suggested_tags: ['storting', 'faktasjekk'],
  });

  if (!created.ok) {
    return {
      ok: false,
      status: created.status,
      error: created.error,
      markdown,
      factReceiptJson,
    };
  }

  return {
    ok: true,
    id: created.id,
    slug: created.slug,
    created: created.created,
    adminUrl: created.adminUrl,
    markdown,
    factReceiptJson,
  };
}