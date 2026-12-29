import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
  canFoldBlogHoldingIntoWeeklyIngest,
  draftHasIngestedWeeklyContent,
} from '@/lib/admin/publishing-studio/newsletter-draft-target';
import { automaticNewsletterUpdatedBy } from '@/lib/admin/publishing-studio/newsletter-automatic-patch';
import { isBlogApprovalHoldingFingerprint } from '@/lib/admin/publishing-studio/newsletter-week';
import {
  holdingFingerprintWeekSortKey,
  normalizePlainIsoWeekKey,
} from '@/lib/admin/publishing-studio/newsletter-holding-week-routing';
import {
  rawItemsFromNewsletterDbRow,
  rowHasNullishItems,
  type NewsletterDraftDbRow,
} from '@/lib/admin/publishing-studio/newsletter-row-read';
import type { NewsletterDraftRow } from '@/lib/admin/publishing-studio/service';
import { getServiceSupabase } from '@/lib/supabase';

export type NewsletterDraftDbRecord = {
  id: string;
  workflow_status: string;
  draft_name: string;
  subject: string;
  preheader: string;
  intro_text: string;
  body_html: string;
  weekly_sources: unknown;
  items: unknown;
  scheduled_at: string | null;
  listmonk_campaign_ref: string | null;
  generation_fingerprint: string | null;
  internal_fact_receipt: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
};

export type HoldingSnapshotForIngest = {
  id: string;
  updatedAt: string;
  workflowStatus: string;
  generationFingerprint: string | null;
  itemsRaw: unknown;
  internalFactReceipt: Record<string, unknown>;
};

export type NewsletterDraftRepo = {
  findById(
    id: string,
  ): Promise<{ row: NewsletterDraftDbRecord | null; error: string | null }>;
  findActiveByFingerprint(
    fingerprint: string,
  ): Promise<{ row: NewsletterDraftDbRecord | null; error: string | null; tableMissing: boolean }>;
  listHoldingSnapshotsForIngest(
    maxIngestWeekKey: string,
  ): Promise<
    | { ok: true; snapshots: HoldingSnapshotForIngest[] }
    | { ok: false; error: string; tableMissing: boolean }
  >;
  insert(
    payload: Record<string, unknown>,
  ): Promise<
    | { ok: true; row: NewsletterDraftDbRecord }
    | { ok: false; error: string; tableMissing: boolean; conflict?: boolean }
  >;
  updateIfUnchanged(args: {
    id: string;
    expectedUpdatedAt: string;
    expectedWorkflowStatus?: string;
    patch: Record<string, unknown>;
    actorUserId?: string | null;
  }): Promise<
    | { ok: true; row: NewsletterDraftDbRecord }
    | { ok: false; conflict: boolean; error?: string }
  >;
  parseRow(row: NewsletterDraftDbRecord): NewsletterDraftRow;
};

const NEWSLETTER_SELECT =
  'id, workflow_status, draft_name, subject, preheader, intro_text, body_html, weekly_sources, items, scheduled_at, listmonk_campaign_ref, generation_fingerprint, internal_fact_receipt, created_at, updated_at, created_by, updated_by';

function isTableMissing(error: { code?: string; message?: string }): boolean {
  return error.code === '42P01' || Boolean(error.message?.includes('does not exist'));
}

function holdingWeekWithinIngestWeek(
  holdingFingerprint: string | null | undefined,
  maxIngestWeekKey: string,
): boolean {
  if (!holdingFingerprint || !isBlogApprovalHoldingFingerprint(holdingFingerprint)) return false;
  const holdingWeek = holdingFingerprintWeekSortKey(holdingFingerprint);
  const ingestWeek = normalizePlainIsoWeekKey(maxIngestWeekKey);
  if (!holdingWeek || !ingestWeek) return false;
  return holdingWeek.localeCompare(ingestWeek) <= 0;
}

export function createSupabaseNewsletterDraftRepo(
  parseRow: (raw: Record<string, unknown>) => NewsletterDraftRow,
): NewsletterDraftRepo {
  return {
    async findById(id) {
      const service = getServiceSupabase();
      const { data, error } = await service
        .from('publishing_newsletter_drafts')
        .select(NEWSLETTER_SELECT)
        .eq('id', id)
        .maybeSingle();

      if (error) {
        logPostgrestError('[newsletter-repo] find by id', error);
        return { row: null, error: error.message };
      }
      if (!data) return { row: null, error: null };
      return { row: data as NewsletterDraftDbRecord, error: null };
    },

    async findActiveByFingerprint(fingerprint) {
      const service = getServiceSupabase();
      const { data, error } = await service
        .from('publishing_newsletter_drafts')
        .select(NEWSLETTER_SELECT)
        .eq('generation_fingerprint', fingerprint)
        .neq('workflow_status', 'avvist')
        .maybeSingle();

      if (error) {
        logPostgrestError('[newsletter-repo] find by fingerprint', error);
        return { row: null, error: error.message, tableMissing: isTableMissing(error) };
      }
      if (!data) return { row: null, error: null, tableMissing: false };
      return {
        row: data as NewsletterDraftDbRecord,
        error: null,
        tableMissing: false,
      };
    },

    async listHoldingSnapshotsForIngest(maxIngestWeekKey) {
      const service = getServiceSupabase();
      const { data, error } = await service
        .from('publishing_newsletter_drafts')
        .select(NEWSLETTER_SELECT)
        .like('generation_fingerprint', 'blog_approval_newsletter_week:%')
        .neq('workflow_status', 'avvist');

      if (error) {
        logPostgrestError('[newsletter-repo] list holdings', error);
        return { ok: false, error: error.message, tableMissing: isTableMissing(error) };
      }

      const snapshots: HoldingSnapshotForIngest[] = [];
      for (const row of data ?? []) {
        const dbRow = row as NewsletterDraftDbRecord;
        if (rowHasNullishItems(dbRow)) {
          return {
            ok: false,
            error: 'Nyhetsbrevholding mangler items i databasen.',
            tableMissing: false,
          };
        }
        const parsed = parseRow(row as Record<string, unknown>);
        if (!canFoldBlogHoldingIntoWeeklyIngest(parsed)) continue;
        if (!holdingWeekWithinIngestWeek(parsed.generationFingerprint, maxIngestWeekKey)) {
          continue;
        }
        snapshots.push({
          id: parsed.id,
          updatedAt: parsed.updatedAt,
          workflowStatus: parsed.workflowStatus,
          generationFingerprint: parsed.generationFingerprint,
          itemsRaw: rawItemsFromNewsletterDbRow(dbRow),
          internalFactReceipt: { ...parsed.internalFactReceipt },
        });
      }

      snapshots.sort((a, b) =>
        holdingFingerprintWeekSortKey(a.generationFingerprint).localeCompare(
          holdingFingerprintWeekSortKey(b.generationFingerprint),
        ),
      );

      return { ok: true, snapshots };
    },

    async insert(payload) {
      const service = getServiceSupabase();
      const { data, error } = await service
        .from('publishing_newsletter_drafts')
        .insert(payload)
        .select(NEWSLETTER_SELECT)
        .single();

      if (error) {
        logPostgrestError('[newsletter-repo] insert', error);
        return {
          ok: false,
          error: error.message,
          tableMissing: isTableMissing(error),
          conflict: error.code === '23505',
        };
      }
      return { ok: true, row: data as NewsletterDraftDbRecord };
    },

    async updateIfUnchanged(args) {
      const service = getServiceSupabase();
      let query = service
        .from('publishing_newsletter_drafts')
        .update({
          ...args.patch,
          updated_by: automaticNewsletterUpdatedBy(args.actorUserId),
        })
        .eq('id', args.id)
        .eq('updated_at', args.expectedUpdatedAt);

      if (args.expectedWorkflowStatus !== undefined) {
        query = query.eq('workflow_status', args.expectedWorkflowStatus);
      }

      const { data, error } = await query.select(NEWSLETTER_SELECT).maybeSingle();

      if (error) {
        logPostgrestError('[newsletter-repo] conditional update', error);
        return { ok: false, conflict: false, error: error.message };
      }
      if (!data) {
        return { ok: false, conflict: true };
      }
      return { ok: true, row: data as NewsletterDraftDbRecord };
    },

    parseRow(row) {
      return parseRow(row as Record<string, unknown>);
    },
  };
}

export { draftHasIngestedWeeklyContent };