import 'server-only';

import type {
  BlogApprovalChannelAction,
  BlogApprovalDraftSource,
} from '@/lib/admin/blog-approval-channel-draft-source';
export type { BlogApprovalChannelAction, BlogApprovalDraftSource } from '@/lib/admin/blog-approval-channel-draft-source';
import { loadApprovedBlogForChannelDrafts } from '@/lib/admin/blog-approval-channel-draft-load';
import {
  blogApprovalHoldingWeekFingerprint,
  blogApprovalNewsletterItemId,
  blogApprovalSomeBodyFromTitleFallback,
  blogApprovalSomeFingerprint,
  buildInitialHoldingNewsletterBody,
  buildNewsletterBodyWhenAddingBlogItem,
  currentOsloIsoWeekKey,
  isOpenBlogApprovalHoldingTarget,
  isOpenWeeklyNewsletterTarget,
  mergeRawNewsletterItems,
  nextIsoWeekKeyAfter,
  recordBlogItemUrlInWeeklySources,
  weeklyBlogUrlsIncludeItemUrl,
  shouldRouteBlogApprovalToNextWeekHolding,
  weeklyNewsletterFingerprintForWeek,
} from '@/lib/admin/blog-approval-channel-drafts-pure';
export {
  blogApprovalNewsletterItemId,
  blogApprovalSomeFingerprint,
} from '@/lib/admin/blog-approval-channel-drafts-pure';
import { appendBlogApprovalFactReceipt } from '@/lib/admin/blog-approval-fact-receipt';
import { godkjenningHref } from '@/lib/admin/hub-routes';
import {
  PUBLISHING_STUDIO_UI_SOME_CHANNELS,
  type PublishingStudioUiSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import { patchNewsletterDraftOptimistic } from '@/lib/admin/publishing-studio/newsletter-concurrency';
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
  getNewsletterDraftByFingerprint,
  getNewsletterDraftForAdmin,
  hasActiveSomeDraftFingerprint,
  type NewsletterDraftRow,
  type SomeDraftRow,
} from '@/lib/admin/publishing-studio/service';
import { editorialQueueItemKey } from '@/lib/admin/redaksjonspult/types';
import { publicBlogPostHref } from '@/lib/admin/public-app-link-urls';
import { createShlinkShortUrlSequential } from '@/lib/admin/publishing-studio/some-motor/short-link';
import { isPublishingReadySomeBody } from '@/lib/admin/publishing-studio/some-motor/text-complete';
import type { BlogPostPublic } from '@/lib/blog/types';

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
      bodyText = blogApprovalSomeBodyFromTitleFallback(channel, args.draft.title, composed.linkUrl);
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

  const weekKey = currentOsloIsoWeekKey();
  if (!weekKey) {
    return { ok: false, status: 500, error: 'Kunne ikke bestemme ukenummer.' };
  }

  const weeklyFp = weeklyNewsletterFingerprintForWeek(weekKey);
  const now = new Date();

  const weeklyLoaded = await getNewsletterDraftByFingerprint(weeklyFp);
  if (weeklyLoaded.tableMissing) {
    return { ok: false, status: 503, error: 'Nyhetsbrev-utkast kan ikke lagres (tabell mangler).' };
  }
  if (weeklyLoaded.readError) {
    return {
      ok: false,
      status: 503,
      error: 'Kunne ikke lese ukentlig nyhetsbrevutkast.',
    };
  }

  let holdingWeekKey = weekKey;
  if (
    shouldRouteBlogApprovalToNextWeekHolding({
      weeklyDraftExists: Boolean(weeklyLoaded.draft),
      weeklyDraftOpen: weeklyLoaded.draft
        ? isOpenWeeklyNewsletterTarget(weeklyLoaded.draft)
        : false,
      now,
    })
  ) {
    holdingWeekKey = nextIsoWeekKeyAfter(weekKey);
  }
  if (!holdingWeekKey) {
    return { ok: false, status: 500, error: 'Kunne ikke bestemme holding-uke for nyhetsbrev.' };
  }

  const holdingFp = blogApprovalHoldingWeekFingerprint(holdingWeekKey);

  const holdingLoaded = holdingFp
    ? await getNewsletterDraftByFingerprint(holdingFp)
    : { draft: null, itemsRaw: null, tableMissing: false, readError: null };

  if (holdingLoaded.readError) {
    return {
      ok: false,
      status: 503,
      error: 'Kunne ikke lese ukens nyhetsbrevholding.',
    };
  }
  if (holdingLoaded.draft && holdingLoaded.itemsRaw === null) {
    return {
      ok: false,
      status: 503,
      error: 'Nyhetsbrevholding mangler items i databasen.',
    };
  }

  const blogMeta = {
    postId: args.draft.id,
    slug,
    factText: args.draft.factReceipt?.trim() || null,
  };

  const targetWeekly =
    weeklyLoaded.draft && isOpenWeeklyNewsletterTarget(weeklyLoaded.draft)
      ? {
          row: weeklyLoaded.draft,
          itemsRaw: weeklyLoaded.itemsRaw ?? [],
          created: false,
        }
      : null;

  const targetHolding =
    !targetWeekly && holdingLoaded.draft && isOpenBlogApprovalHoldingTarget(holdingLoaded.draft)
      ? {
          row: holdingLoaded.draft,
          itemsRaw: holdingLoaded.itemsRaw ?? [],
          created: false,
        }
      : null;

  const target = targetWeekly ?? targetHolding;

  if (target) {
    if (
      targetWeekly &&
      weeklyBlogUrlsIncludeItemUrl(targetWeekly.row.storedWeeklyBlogUrls, item)
    ) {
      const links = newsletterDraftLinks(targetWeekly.row.id);
      return {
        ok: true,
        created: false,
        workflowStatus: 'til_godkjenning',
        draftId: targetWeekly.row.id,
        godkjenningUrl: links.godkjenningUrl,
        adminUrl: links.adminUrl,
        message: 'Blogginnlegget ligger allerede i nyhetsbrevutkastet.',
      };
    }

    const mergedPreview = mergeRawNewsletterItems(target.itemsRaw, item);

    const patched = await patchNewsletterDraftOptimistic({
      target: {
        id: target.row.id,
        updatedAt: target.row.updatedAt,
        workflowStatus: target.row.workflowStatus,
      },
      actorUserId: args.adminUserId,
      idempotentNoOp: true,
      buildPatch: (fresh) => {
        const built = buildNewsletterBodyWhenAddingBlogItem({
          bodyHtml: fresh.bodyHtml,
          introText: fresh.introText,
          itemsRaw: fresh.itemsRaw,
          newItem: item,
        });
        if (!built.added && built.alreadyInHtml) {
          return null;
        }
        const patch: Record<string, unknown> = {
          items: built.items,
          body_html: built.bodyHtml,
          internal_fact_receipt: appendBlogApprovalFactReceipt(
            fresh.internalFactReceipt,
            blogMeta,
          ),
        };
        if (isOpenWeeklyNewsletterTarget(fresh)) {
          patch.weekly_sources = recordBlogItemUrlInWeeklySources(
            { ...(fresh.weeklySources ?? {}), blog_urls: fresh.storedWeeklyBlogUrls },
            item.url,
          );
        }
        return patch;
      },
    });

    if (!patched.ok) {
      return { ok: false, status: patched.status, error: patched.error };
    }

    const links = newsletterDraftLinks(patched.draft.id);
    const duplicateInDraft =
      targetWeekly &&
      weeklyBlogUrlsIncludeItemUrl(patched.draft.storedWeeklyBlogUrls, item) &&
      !mergedPreview.added;
    return {
      ok: true,
      created: false,
      workflowStatus: 'til_godkjenning',
      draftId: patched.draft.id,
      godkjenningUrl: links.godkjenningUrl,
      adminUrl: links.adminUrl,
      message: duplicateInDraft
        ? 'Blogginnlegget ligger allerede i nyhetsbrevutkastet.'
        : 'Blogginnlegg lagt til i nyhetsbrevutkastet.',
    };
  }

  if (!holdingFp) {
    return { ok: false, status: 500, error: 'Kunne ikke opprette ukeholding for nyhetsbrev.' };
  }

  const initial = buildInitialHoldingNewsletterBody({
    introText: teaser ?? '',
    newItem: item,
  });

  const created = await createNewsletterDraftForAdmin(
    {
      draft_name: `Blogg — uke ${holdingWeekKey}`,
      subject: `Blogginnlegg — uke ${holdingWeekKey}`,
      preheader: teaser ?? '',
      intro_text: teaser ?? '',
      body_html: initial.bodyHtml,
      weekly_sources: {},
      items: initial.items,
      workflow_status: 'til_godkjenning',
      generation_fingerprint: holdingFp,
      internal_fact_receipt: appendBlogApprovalFactReceipt({}, blogMeta),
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
    message: `Blogginnlegg lagt i nyhetsbrevholding for uke ${holdingWeekKey}.`,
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