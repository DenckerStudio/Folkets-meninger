import { requireAdmin } from '@/lib/admin/gate';
import {
  applyBlogDraftPayloadVerdict,
  type BlogDraftApproveOptions,
} from '@/lib/admin/blog-draft-payload-verdict';
import { revalidateBlogPublicCaches } from '@/lib/blog/revalidate-public';
import {
  listAboutBlogPendingDrafts,
  type AboutBlogPendingDraft,
} from '@/lib/blog/about-blog-pending';

export type AboutBlogPendingApiResponse = {
  status: number;
  body: Record<string, unknown>;
};

function serializeDraft(row: AboutBlogPendingDraft) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    source_event: row.sourceEvent,
    is_milestone: row.isMilestone,
    review_state: row.reviewState,
    updated_at: row.updatedAt,
    admin_url: row.payloadAdminUrl,
  };
}

function parseShareOnBluesky(
  record: Record<string, unknown>,
): { ok: true; value: boolean | undefined } | { ok: false; message: string } {
  if (record.share_on_bluesky === undefined) {
    return { ok: true, value: undefined };
  }
  if (typeof record.share_on_bluesky !== 'boolean') {
    return { ok: false, message: 'share_on_bluesky må være true eller false' };
  }
  return { ok: true, value: record.share_on_bluesky };
}

export async function handleAboutBlogPendingList(
  deps: { requireAdmin: typeof requireAdmin } = { requireAdmin },
): Promise<AboutBlogPendingApiResponse> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }

  const listed = await listAboutBlogPendingDrafts(40);
  return {
    status: 200,
    body: {
      drafts: listed.drafts.map(serializeDraft),
      cms_configured: listed.cmsConfigured,
      cms_lookup_failed: listed.lookupFailed,
    },
  };
}

const PENDING_ACTIONS = ['publish', 'discard'] as const;
type PendingAction = (typeof PENDING_ACTIONS)[number];

export async function handleAboutBlogPendingAction(
  request: Request,
  deps: {
    requireAdmin: typeof requireAdmin;
    applyVerdict: typeof applyBlogDraftPayloadVerdict;
    revalidate: typeof revalidateBlogPublicCaches;
  } = {
    requireAdmin,
    applyVerdict: applyBlogDraftPayloadVerdict,
    revalidate: revalidateBlogPublicCaches,
  },
): Promise<AboutBlogPendingApiResponse> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return { status: 400, body: { error: 'invalid_json', message: 'Ugyldig JSON' } };
  }

  if (!json || typeof json !== 'object') {
    return { status: 400, body: { error: 'invalid_input', message: 'Ugyldig forespørsel' } };
  }

  const record = json as Record<string, unknown>;
  const id = typeof record.id === 'string' ? record.id.trim() : '';
  const action = record.action;
  if (!id) {
    return { status: 400, body: { error: 'invalid_input', message: 'Mangler id' } };
  }
  if (typeof action !== 'string' || !PENDING_ACTIONS.includes(action as PendingAction)) {
    return { status: 400, body: { error: 'invalid_input', message: 'Ugyldig handling' } };
  }

  const verdict = action === 'publish' ? 'approve' : 'reject';

  let approveOptions: BlogDraftApproveOptions | undefined;
  if (action === 'publish') {
    const shareParsed = parseShareOnBluesky(record);
    if (!shareParsed.ok) {
      return {
        status: 400,
        body: { error: 'invalid_input', message: shareParsed.message },
      };
    }
    if (shareParsed.value !== undefined) {
      approveOptions = { shareOnBluesky: shareParsed.value };
    }
  }

  const cms = await deps.applyVerdict(id, verdict, {}, approveOptions);
  if (!cms.ok) {
    return { status: cms.status, body: { error: 'cms_error', message: cms.error } };
  }

  if (verdict === 'approve') {
    deps.revalidate(cms.slug);
  }

  return {
    status: 200,
    body: {
      ok: true,
      id,
      action,
      slug: cms.slug,
      idempotent: cms.idempotent,
    },
  };
}