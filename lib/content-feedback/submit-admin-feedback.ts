import {
  applyBlogDraftPayloadVerdict,
  scheduleBlogDraftPayload,
} from '@/lib/admin/blog-draft-payload-verdict';
import { revalidateBlogPublicCaches } from '@/lib/blog/revalidate-public';
import {
  adminContentFeedbackBodySchema,
  validateRejectionDetail,
  type AdminContentFeedbackBody,
} from '@/lib/content-feedback/validation';
import { submitAdminContentFeedbackRpc } from '@/lib/content-feedback/service';

export type SubmitAdminContentFeedbackResult =
  | { ok: true; id: string; regeneration: boolean; regeneration_hint?: string }
  | { ok: false; status: number; error: string };

export function parseAdminContentFeedbackBody(
  raw: unknown,
): { ok: true; body: AdminContentFeedbackBody } | { ok: false; status: number; error: string } {
  const parsed = adminContentFeedbackBodySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, status: 400, error: 'Ugyldig forespørsel' };
  }

  const detailError = validateRejectionDetail(
    parsed.data.verdict,
    parsed.data.aspects,
    parsed.data.reason_tags,
  );
  if (detailError) {
    return { ok: false, status: 400, error: detailError };
  }

  return { ok: true, body: parsed.data };
}

export async function submitAdminContentFeedback(
  adminUserId: string,
  body: AdminContentFeedbackBody,
): Promise<SubmitAdminContentFeedbackResult> {
  const detailError = validateRejectionDetail(body.verdict, body.aspects, body.reason_tags);
  if (detailError) {
    return { ok: false, status: 400, error: detailError };
  }

  let blogSlug: string | null = null;
  if (body.content_type === 'blog_post') {
    if (body.verdict === 'approve' && body.scheduled_publish_at) {
      const cms = await scheduleBlogDraftPayload(body.content_id, body.scheduled_publish_at);
      if (!cms.ok) {
        return { ok: false, status: cms.status, error: cms.error };
      }
      blogSlug = cms.slug;
    } else {
      const cms = await applyBlogDraftPayloadVerdict(body.content_id, body.verdict);
      if (!cms.ok) {
        return { ok: false, status: cms.status, error: cms.error };
      }
      blogSlug = cms.slug;
    }
  }

  try {
    const result = await submitAdminContentFeedbackRpc(adminUserId, body);
    if (blogSlug) {
      revalidateBlogPublicCaches(blogSlug);
    }
    return {
      ok: true,
      id: result.id,
      regeneration: result.regeneration,
      regeneration_hint: result.regeneration_hint,
    };
  } catch (error) {
    console.error('content-feedback submit failed', error);
    return { ok: false, status: 500, error: 'Kunne ikke lagre tilbakemelding' };
  }
}
