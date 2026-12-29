import 'server-only';

import type {
  BlogApprovalChannelAction,
  BlogApprovalDraftSource,
} from '@/lib/admin/blog-approval-channel-draft-source';
export type { BlogApprovalChannelAction, BlogApprovalDraftSource } from '@/lib/admin/blog-approval-channel-draft-source';
import { loadApprovedBlogForChannelDrafts } from '@/lib/admin/blog-approval-channel-draft-load';
import {
  appendBlogApprovalFactReceipt,
  appendBlogItemToNewsletterBodyHtml,
  blogApprovalNewsletterItemId,
  blogApprovalSomeFingerprint,
  blogApprovalStandaloneNewsletterFingerprint,
  mergeNewsletterBlogItem,
  pickOpenNewsletterDraft,
  renderNewsletterBlogItemBlock,
} from '@/lib/admin/blog-approval-channel-drafts-pure';
export {
  blogApprovalNewsletterItemId,
  blogApprovalSomeFingerprint,
  blogApprovalStandaloneNewsletterFingerprint,
  mergeNewsletterBlogItem,
} from '@/lib/admin/blog-approval-channel-drafts-pure';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { godkjenningHref } from '@/lib/admin/hub-routes';
import {
  PUBLISHING_STUDIO_UI_SOME_CHANNELS,
  type PublishingStudioUiSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import { composeSomeMotorPost } from '@/lib/admin/publishing-studio/some-motor/compose-post';
import { buildBlogSomeBundle } from '@/lib/admin/publishing-studio/some-motor/blog-some-corpus';
import {
  publiseringsstudioNewsletterDraftHref,
  publiseringsstudioSomeDraftHref,
} from '@/lib/admin/publishing-studio/navigation';
import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';
import {
  createAutoSomeDraftIfAbsent,
  createNewsletterDraftForAdmin,
  getNewsletterDraftForAdmin,
  hasActiveSomeDraftFingerprint,
  listNewsletterDraftsForAdmin,
  type NewsletterDraftRow,
  type SomeDraftRow,
} from '@/lib/admin/publishing-studio/service';
import { editorialQueueItemKey } from '@/lib/admin/redaksjonspult/types';
import { publicBlogPostHref } from '@/lib/admin/public-app-link-urls';
import { createShlinkShortUrlSequential } from '@/lib/admin/publishing-studio/some-motor/short-link';
import { isPublishingReadySomeBody } from '@/lib/admin/publishing-studio/some-motor/text-complete';
import type { BlogPostPublic } from '@/lib/blog/types';
import { getServiceSupabase } from '@/lib/supabase';

function draftToBlogPostPublic(draft: BlogApprovalDraftSource): BlogPostPublic {
  return {
    slug: draft.slug,
    title: draft.title,
    excerpt: draft.excerpt,
    body_md: draft.bodyMarkdown,
    tags: [],
    related_sak_ids: [],
    related_horing_ids: [],
    published_at: null,
    updated_at: null,
    category_slug: null,
    category_name: null,
    featured: false,
    hero_image_url: null,
    reading_time_minutes: 0,
    authors: [],
    ai_assisted: false,
    seo_title: null,
    seo_description: null,
    author_label: 'Folkets Meninger',
    argument_map: null,
    sources: [],
  };
}

function internalFactReceiptForBlog(draft: BlogApprovalDraftSource): Record<string, unknown> {
  const text = draft.factReceipt?.trim();
  if (!text) return { schema: 'fm-admin-blog-fact-receipt-v1' };
  return { schema: 'fm-admin-blog-fact-receipt-v1', text };
}

function someDraftLinks(draftId: string): { godkjenningUrl: string; adminUrl: string } {
  const key = editorialQueueItemKey('some-utkast', draftId);
  return {
    godkjenningUrl: godkjenningHref('publisering', { item: key }),
    adminUrl: publiseringsstudioSomeDraftHref(draftId),
  };
}

function newsletterDraftLinks(draftId: string): { godkjenningUrl: string; adminUrl: string } {
  const key = editorialQueueItemKey('nyhetsbrev-utkast', draftId);
  return {
    godkjenningUrl: godkjenningHref('publisering', { item: key }),
    adminUrl: publiseringsstudioNewsletterDraftHref(draftId),
  };
}

export type BlogApprovalSomeChannelResult = {
  channel: PublishingStudioUiSomeChannel;
  created: boolean;
  workflowStatus: 'til_godkjenning';
  draftId: string | null;
  godkjenningUrl: string | null;
  adminUrl: string | null;
  message: string;
};

export type BlogApprovalChannelResult =
  | {
      ok: true;
      action: 'some';
      channels: BlogApprovalSomeChannelResult[];
    }
  | {
      ok: true;
      action: 'shlink';
      created: boolean;
      longUrl: string;
      shortUrl: string;
      message: string;
    }
  | {
      ok: true;
      action: 'newsletter';
      created: boolean;
      workflowStatus: 'til_godkjenning';
      draftId: string;
      godkjenningUrl: string;
      adminUrl: string;
      message: string;
    }
  | { ok: false; status: number; error: string };

async function patchNewsletterDraftForBlogApproval(args: {
  target: NewsletterDraftRow;
  patch: Record<string, unknown>;
  adminUserId: string;
}): Promise<{ draft: NewsletterDraftRow | null; conflict: boolean }> {
  const attempt = async (row: NewsletterDraftRow) => {
    const service = getServiceSupabase();
    const { data, error } = await service
      .from('publishing_newsletter_drafts')
      .update({
        ...args.patch,
        updated_by: args.adminUserId,
      })
      .eq('id', row.id)
      .eq('updated_at', row.updatedAt)
      .eq('workflow_status', row.workflowStatus)
      .select(
        'id, workflow_status, draft_name, subject, preheader, intro_text, body_html, weekly_sources, items, scheduled_at, listmonk_campaign_ref, generation_fingerprint, internal_fact_receipt, created_at, updated_at',
      )
      .maybeSingle();
    if (error) {
      logPostgrestError('[admin/blog-approval] newsletter patch', error);
      return { draft: null as NewsletterDraftRow | null, conflict: false };
    }
    if (!data) {
      return { draft: null, conflict: true };
    }
    const draft = await getNewsletterDraftForAdmin(String(data.id));
    return { draft: draft.draft, conflict: false };
  };

  let result = await attempt(args.target);
  if (result.draft || !result.conflict) {
    return result;
  }

  const reloaded = await getNewsletterDraftForAdmin(args.target.id);
  if (!reloaded.draft) {
    return { draft: null, conflict: false };
  }
  result = await attempt(reloaded.draft);
  return result;
}

export async function createBlogApprovalSomeDrafts(args: {
  draft: BlogApprovalDraftSource;
  adminUserId: string;
}): Promise<
  | { ok: true; channels: BlogApprovalSomeChannelResult[] }
  | { ok: false; status: number; error: string }
> {
  const slug = args.draft.slug.trim();
  if (!slug) {
    return { ok: false, status: 400, error: 'Blogginnlegg mangler nettadresse.' };
  }

  const bundle = buildBlogSomeBundle(draftToBlogPostPublic(args.draft));
  if (!bundle.ok) {
    return { ok: false, status: 400, error: bundle.reason };
  }

  const longUrl = publicBlogPostHref(slug);
  if (!longUrl) {
    return { ok: false, status: 400, error: 'Blogginnlegg mangler nettadresse.' };
  }
  const factReceipt = internalFactReceiptForBlog(args.draft);
  const channels: BlogApprovalSomeChannelResult[] = [];

  for (const channel of PUBLISHING_STUDIO_UI_SOME_CHANNELS) {
    const fingerprint = blogApprovalSomeFingerprint(slug, channel);
    const dedup = await hasActiveSomeDraftFingerprint(channel, fingerprint);
    if (dedup.tableMissing) {
      return { ok: false, status: 503, error: 'SoMe-utkast kan ikke lagres (tabell mangler).' };
    }

    if (dedup.exists) {
      channels.push({
        channel,
        created: false,
        workflowStatus: 'til_godkjenning',
        draftId: null,
        godkjenningUrl: godkjenningHref('publisering'),
        adminUrl: null,
        message: 'SoMe-utkastet finnes allerede.',
      });
      continue;
    }

    const composed = await composeSomeMotorPost({
      channel,
      linkUrl: longUrl,
      deterministicTemplate: bundle.suggestedBody,
      llmFactsBlock: bundle.sourceCorpus,
      skipLlm: true,
    });

    let bodyText = composed.bodyText.replace(/\s+/g, ' ').trim();
    if (!bodyText || !isPublishingReadySomeBody(bodyText)) {
      bodyText = args.draft.title.trim();
    }
    if (!bodyText) {
      return {
        ok: false,
        status: 400,
        error: 'Kunne ikke lage SoMe-tekst fra blogginnlegget.',
      };
    }

    const inserted = await createAutoSomeDraftIfAbsent(
      {
        channel,
        body_text: bodyText,
        link_url: composed.linkUrl,
        hashtags: composed.hashtags,
        related_kind: 'blog',
        related_id: slug,
        related_title: args.draft.title.trim(),
        generation_fingerprint: fingerprint,
        auto_source_kind: 'blog',
        internal_fact_receipt: {
          ...factReceipt,
          copySource: composed.copySource,
          fromBlogApproval: true,
        },
      },
      args.adminUserId,
    );

    if (inserted.tableMissing) {
      return { ok: false, status: 503, error: 'SoMe-utkast kan ikke lagres (tabell mangler).' };
    }
    if (inserted.status === 'error') {
      return {
        ok: false,
        status: 503,
        error: inserted.error ?? 'Kunne ikke lagre SoMe-utkast.',
      };
    }

    if (inserted.status === 'duplicate' || !inserted.draft) {
      channels.push({
        channel,
        created: false,
        workflowStatus: 'til_godkjenning',
        draftId: null,
        godkjenningUrl: godkjenningHref('publisering'),
        adminUrl: null,
        message: 'SoMe-utkastet finnes allerede.',
      });
      continue;
    }

    const links = someDraftLinks(inserted.draft.id);
    channels.push({
      channel,
      created: true,
      workflowStatus: 'til_godkjenning',
      draftId: inserted.draft.id,
      godkjenningUrl: links.godkjenningUrl,
      adminUrl: links.adminUrl,
      message: 'SoMe-utkast lagt i utkastkøen.',
    });
  }

  return { ok: true, channels };
}

export async function resolveBlogApprovalShortLink(args: {
  slug: string;
}): Promise<
  | { ok: true; created: boolean; longUrl: string; shortUrl: string; message: string }
  | { ok: false; status: number; error: string }
> {
  const slug = args.slug.trim();
  if (!slug) {
    return { ok: false, status: 400, error: 'Blogginnlegg mangler nettadresse.' };
  }
  const longUrl = publicBlogPostHref(slug);
  if (!longUrl) {
    return { ok: false, status: 400, error: 'Blogginnlegg mangler nettadresse.' };
  }

  const created = await createShlinkShortUrlSequential(longUrl, {
    tags: ['blogg', 'godkjenning'],
  });
  if (!created.ok) {
    return { ok: false, status: created.status, error: created.error };
  }

  return {
    ok: true,
    created: false,
    longUrl,
    shortUrl: created.shortUrl.shortUrl,
    message: 'Kortlenke klar.',
  };
}

export async function addBlogPostToNewsletterDraft(args: {
  draft: BlogApprovalDraftSource;
  adminUserId: string;
}): Promise<
  | {
      ok: true;
      created: boolean;
      workflowStatus: 'til_godkjenning';
      draftId: string;
      godkjenningUrl: string;
      adminUrl: string;
      message: string;
    }
  | { ok: false; status: number; error: string }
> {
  const slug = args.draft.slug.trim();
  const title = args.draft.title.trim();
  if (!slug || !title) {
    return { ok: false, status: 400, error: 'Blogginnlegg mangler tittel eller nettadresse.' };
  }

  const url = publicBlogPostHref(slug);
  if (!url) {
    return { ok: false, status: 400, error: 'Blogginnlegg mangler nettadresse.' };
  }

  const teaser = args.draft.excerpt?.trim() || null;
  const item: NewsletterDraftItem = {
    id: blogApprovalNewsletterItemId(slug),
    kind: 'blog',
    title,
    url,
    teaser,
    eventDate: null,
  };

  const { drafts, tableMissing } = await listNewsletterDraftsForAdmin();
  if (tableMissing) {
    return { ok: false, status: 503, error: 'Nyhetsbrev-utkast kan ikke lagres (tabell mangler).' };
  }

  const target = pickOpenNewsletterDraft(drafts);
  const factReceiptPatch = appendBlogApprovalFactReceipt(
    {},
    {
      postId: args.draft.id,
      slug,
      factText: args.draft.factReceipt?.trim() || null,
    },
  );

  if (target) {
  const bodyAppend = appendBlogItemToNewsletterBodyHtml(target.bodyHtml, item);
    const merged = mergeNewsletterBlogItem(target.items, item);
    const alreadyInNewsletter = !merged.added && !bodyAppend.added;

    if (alreadyInNewsletter) {
      const links = newsletterDraftLinks(target.id);
      return {
        ok: true,
        created: false,
        workflowStatus: 'til_godkjenning',
        draftId: target.id,
        godkjenningUrl: links.godkjenningUrl,
        adminUrl: links.adminUrl,
        message: 'Blogginnlegget ligger allerede i nyhetsbrevutkastet.',
      };
    }

    const mergedFactReceipt = appendBlogApprovalFactReceipt(target.internalFactReceipt, {
      postId: args.draft.id,
      slug,
      factText: args.draft.factReceipt?.trim() || null,
    });

    const patched = await patchNewsletterDraftForBlogApproval({
      target,
      adminUserId: args.adminUserId,
      patch: {
        items: merged.items,
        body_html: bodyAppend.bodyHtml,
        workflow_status: 'til_godkjenning',
        internal_fact_receipt: mergedFactReceipt,
      },
    });

    if (!patched.draft) {
      return {
        ok: false,
        status: patched.conflict ? 409 : 404,
        error: patched.conflict
          ? 'Nyhetsbrevutkastet ble endret av noen andre — prøv igjen.'
          : 'Fant ikke nyhetsbrevutkastet.',
      };
    }
    const links = newsletterDraftLinks(patched.draft.id);
    return {
      ok: true,
      created: false,
      workflowStatus: 'til_godkjenning',
      draftId: patched.draft.id,
      godkjenningUrl: links.godkjenningUrl,
      adminUrl: links.adminUrl,
      message: 'Blogginnlegg lagt til i nyhetsbrevutkastet.',
    };
  }

  const fingerprint = blogApprovalStandaloneNewsletterFingerprint(args.draft.id);
  const service = getServiceSupabase();
  const { data: existingByFp } = await service
    .from('publishing_newsletter_drafts')
    .select('id')
    .eq('generation_fingerprint', fingerprint)
    .neq('workflow_status', 'avvist')
    .maybeSingle();
  if (existingByFp && typeof existingByFp.id === 'string') {
    const links = newsletterDraftLinks(existingByFp.id);
    return {
      ok: true,
      created: false,
      workflowStatus: 'til_godkjenning',
      draftId: existingByFp.id,
      godkjenningUrl: links.godkjenningUrl,
      adminUrl: links.adminUrl,
      message: 'Nyhetsbrevutkastet finnes allerede for dette blogginnlegget.',
    };
  }

  const created = await createNewsletterDraftForAdmin(
    {
      draft_name: `Blogg: ${title.slice(0, 60)}`,
      subject: title,
      preheader: teaser ?? '',
      intro_text: teaser ?? '',
      body_html: renderNewsletterBlogItemBlock(item),
      weekly_sources: {},
      items: [item],
      workflow_status: 'til_godkjenning',
      generation_fingerprint: fingerprint,
      internal_fact_receipt: factReceiptPatch,
    },
    args.adminUserId,
  );

  if (created.tableMissing) {
    return { ok: false, status: 503, error: 'Nyhetsbrev-utkast kan ikke lagres (tabell mangler).' };
  }
  if (!created.draft) {
    return {
      ok: false,
      status: 503,
      error: created.error ?? 'Kunne ikke opprette nyhetsbrevutkast.',
    };
  }

  const links = newsletterDraftLinks(created.draft.id);
  return {
    ok: true,
    created: true,
    workflowStatus: 'til_godkjenning',
    draftId: created.draft.id,
    godkjenningUrl: links.godkjenningUrl,
    adminUrl: links.adminUrl,
    message: 'Nytt nyhetsbrevutkast lagt i utkastkøen.',
  };
}

export async function runBlogApprovalChannelAction(args: {
  action: BlogApprovalChannelAction;
  postId: string;
  adminUserId: string;
}): Promise<BlogApprovalChannelResult> {
  const loaded = await loadApprovedBlogForChannelDrafts(args.postId);
  if (!loaded.ok) {
    return { ok: false, status: loaded.status, error: loaded.error };
  }

  const draft = loaded.draft;
  const channelArgs = { draft, adminUserId: args.adminUserId };

  switch (args.action) {
    case 'some': {
      const result = await createBlogApprovalSomeDrafts(channelArgs);
      if (!result.ok) return result;
      return { ok: true, action: 'some', channels: result.channels };
    }
    case 'shlink': {
      const result = await resolveBlogApprovalShortLink({ slug: draft.slug });
      if (!result.ok) return result;
      const { ok: _ok, ...payload } = result;
      return { ok: true, action: 'shlink', ...payload };
    }
    case 'newsletter': {
      const result = await addBlogPostToNewsletterDraft(channelArgs);
      if (!result.ok) return result;
      const { ok: _ok, ...payload } = result;
      return { ok: true, action: 'newsletter', ...payload };
    }
    default: {
      const _exhaustive: never = args.action;
      return _exhaustive;
    }
  }
}

/** Hjelper for tester: bekrefter at auto-opprettede SoMe-utkast starter i kø. */
export function assertSomeDraftQueued(draft: SomeDraftRow | null): boolean {
  return draft?.workflowStatus === 'til_godkjenning';
}

/** Hjelper for tester: bekrefter at nyhetsbrevutkast ikke sendes til Listmonk her. */
export async function newsletterDraftHasNoListmonkRef(draftId: string): Promise<boolean> {
  const row = await getNewsletterDraftForAdmin(draftId);
  if (!row.draft) return true;
  return !row.draft.listmonkCampaignRef?.trim();
}