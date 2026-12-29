import { automaticNewsletterUpdatedBy } from '@/lib/admin/publishing-studio/newsletter-automatic-patch';
import {
  canFoldBlogHoldingIntoWeeklyIngest,
} from '@/lib/admin/publishing-studio/newsletter-draft-target';
import {
  holdingFingerprintWeekSortKey,
  normalizePlainIsoWeekKey,
} from '@/lib/admin/publishing-studio/newsletter-holding-week-routing';
import {
  rawItemsFromNewsletterDbRow,
  rowHasNullishItems,
} from '@/lib/admin/publishing-studio/newsletter-row-read';
import type {
  HoldingSnapshotForIngest,
  NewsletterDraftDbRecord,
  NewsletterDraftRepo,
} from '@/lib/admin/publishing-studio/newsletter-draft-repo';
import { isBlogApprovalHoldingFingerprint } from '@/lib/admin/publishing-studio/newsletter-week';
import type { NewsletterDraftRow } from '@/lib/admin/publishing-studio/service';

function newId(): string {
  return crypto.randomUUID();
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

export function createInMemoryNewsletterDraftRepo(
  parseRow: (raw: Record<string, unknown>) => NewsletterDraftRow,
): NewsletterDraftRepo & {
  rows: Map<string, NewsletterDraftDbRecord>;
  /** Test hook: run between snapshot read and settle. */
  onAfterWeeklySaved?: () => void;
} {
  const rows = new Map<string, NewsletterDraftDbRecord>();
  const repo: NewsletterDraftRepo & {
    rows: Map<string, NewsletterDraftDbRecord>;
    onAfterWeeklySaved?: () => void;
  } = {
    rows,
    onAfterWeeklySaved: undefined,

    async findById(id) {
      return { row: rows.get(id) ?? null, error: null };
    },

    async findActiveByFingerprint(fingerprint) {
      for (const row of rows.values()) {
        if (row.generation_fingerprint === fingerprint && row.workflow_status !== 'avvist') {
          return { row, error: null, tableMissing: false };
        }
      }
      return { row: null, error: null, tableMissing: false };
    },

    async listHoldingSnapshotsForIngest(maxIngestWeekKey) {
      const snapshots: HoldingSnapshotForIngest[] = [];
      for (const row of rows.values()) {
        if (row.workflow_status === 'avvist') continue;
        const fp = row.generation_fingerprint;
        if (!fp || !fp.startsWith('blog_approval_newsletter_week:')) continue;
        const dbRow = row;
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
      for (const row of rows.values()) {
        if (
          payload.generation_fingerprint &&
          row.generation_fingerprint === payload.generation_fingerprint &&
          row.workflow_status !== 'avvist'
        ) {
          return { ok: false, error: 'unique', tableMissing: false, conflict: true };
        }
      }
      const now = new Date().toISOString();
      const id = newId();
      const row = {
        id,
        workflow_status: String(payload.workflow_status ?? 'til_godkjenning'),
        draft_name: String(payload.draft_name ?? ''),
        subject: String(payload.subject ?? ''),
        preheader: String(payload.preheader ?? ''),
        intro_text: String(payload.intro_text ?? ''),
        body_html: String(payload.body_html ?? ''),
        weekly_sources: payload.weekly_sources ?? null,
        items: payload.items ?? [],
        scheduled_at: (payload.scheduled_at as string | null) ?? null,
        listmonk_campaign_ref: (payload.listmonk_campaign_ref as string | null) ?? null,
        generation_fingerprint: (payload.generation_fingerprint as string | null) ?? null,
        internal_fact_receipt:
          payload.internal_fact_receipt && typeof payload.internal_fact_receipt === 'object'
            ? (payload.internal_fact_receipt as Record<string, unknown>)
            : {},
        created_at: now,
        updated_at: now,
        created_by: (payload.created_by as string | null) ?? null,
        updated_by: automaticNewsletterUpdatedBy(payload.updated_by as string | null | undefined),
      } satisfies NewsletterDraftDbRecord;
      rows.set(id, row);
      return { ok: true, row };
    },

    async updateIfUnchanged(args) {
      const current = rows.get(args.id);
      if (!current) {
        return { ok: false, conflict: false, error: 'missing' };
      }
      if (current.updated_at !== args.expectedUpdatedAt) {
        return { ok: false, conflict: true };
      }
      if (
        args.expectedWorkflowStatus !== undefined &&
        current.workflow_status !== args.expectedWorkflowStatus
      ) {
        return { ok: false, conflict: true };
      }

      const now = new Date().toISOString();
      const patch = args.patch;
      const next: NewsletterDraftDbRecord = {
        ...current,
        workflow_status:
          typeof patch.workflow_status === 'string'
            ? patch.workflow_status
            : current.workflow_status,
        draft_name: typeof patch.draft_name === 'string' ? patch.draft_name : current.draft_name,
        subject: typeof patch.subject === 'string' ? patch.subject : current.subject,
        preheader: typeof patch.preheader === 'string' ? patch.preheader : current.preheader,
        intro_text: typeof patch.intro_text === 'string' ? patch.intro_text : current.intro_text,
        body_html: typeof patch.body_html === 'string' ? patch.body_html : current.body_html,
        weekly_sources:
          patch.weekly_sources !== undefined ? patch.weekly_sources : current.weekly_sources,
        items: patch.items !== undefined ? patch.items : current.items,
        internal_fact_receipt:
          patch.internal_fact_receipt && typeof patch.internal_fact_receipt === 'object'
            ? (patch.internal_fact_receipt as Record<string, unknown>)
            : current.internal_fact_receipt,
        updated_at: now,
        updated_by: automaticNewsletterUpdatedBy(args.actorUserId),
      };
      rows.set(args.id, next);
      return { ok: true, row: next };
    },

    parseRow(row) {
      return parseRow(row as Record<string, unknown>);
    },
  };

  return repo;
}

export function seedInMemoryNewsletterRow(
  repo: ReturnType<typeof createInMemoryNewsletterDraftRepo>,
  partial: Partial<NewsletterDraftDbRecord> & Pick<NewsletterDraftDbRecord, 'generation_fingerprint'>,
): NewsletterDraftDbRecord {
  const now = new Date().toISOString();
  const row: NewsletterDraftDbRecord = {
    id: partial.id ?? newId(),
    workflow_status: partial.workflow_status ?? 'til_godkjenning',
    draft_name: partial.draft_name ?? 'Test',
    subject: partial.subject ?? 'Test',
    preheader: partial.preheader ?? '',
    intro_text: partial.intro_text ?? '',
    body_html: partial.body_html ?? '',
    weekly_sources: partial.weekly_sources ?? null,
    items: partial.items ?? [],
    scheduled_at: partial.scheduled_at ?? null,
    listmonk_campaign_ref: partial.listmonk_campaign_ref ?? null,
    generation_fingerprint: partial.generation_fingerprint,
    internal_fact_receipt: partial.internal_fact_receipt ?? {},
    created_at: partial.created_at ?? now,
    updated_at: partial.updated_at ?? now,
    created_by: partial.created_by ?? null,
    updated_by: partial.updated_by ?? null,
  };
  repo.rows.set(row.id, row);
  return row;
}