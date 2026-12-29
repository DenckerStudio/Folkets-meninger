import type { BlogApprovalChannelAction } from '@/lib/admin/blog-approval-channel-draft-source';
import {
  BLOG_NEWSLETTER_DEFER_NO_OPEN_DRAFT_MESSAGE,
  BLOG_NEWSLETTER_DEFER_NOT_PUBLISHED_MESSAGE,
} from '@/lib/admin/publishing-studio/newsletter-weekly-append';

type E2eSomeRecord = {
  postId: string;
  channel: 'x' | 'bluesky';
  workflowStatus: 'til_godkjenning';
};

type E2eNewsletterOpenWeekly = {
  draftId: string;
  itemIds: Set<string>;
};

type E2eShlinkRecord = {
  slug: string;
  shortUrl: string;
};

const someDrafts = new Map<string, E2eSomeRecord>();
let openWeeklyNewsletter: E2eNewsletterOpenWeekly | null = null;
const shlinkBySlug = new Map<string, E2eShlinkRecord>();

/** Simulerer et åpent ukenyhetsbrev fra n8n (fredag-ingest). */
export function e2eSetOpenWeeklyNewsletterDraft(draftId = 'e2e-weekly-newsletter-open'): void {
  openWeeklyNewsletter = { draftId, itemIds: new Set() };
}

export function e2eResetBlogChannelDrafts(): void {
  someDrafts.clear();
  openWeeklyNewsletter = null;
  shlinkBySlug.clear();
}

const E2E_BLOG_POST = {
  '900002': {
    slug: 'e2e-bloggutkast',
    title: 'E2E bloggutkast',
    cmsStatus: 'draft' as const,
  },
  '900003': {
    slug: 'e2e-blogg-publisert',
    title: 'E2E publisert',
    cmsStatus: 'published' as const,
  },
} as const;

export function e2eRunBlogChannelDraftAction(input: {
  action: BlogApprovalChannelAction;
  postId: string;
}):
  | { ok: true; result: Record<string, unknown> }
  | { ok: false; error: string; status: number } {
  const blog = E2E_BLOG_POST[input.postId as keyof typeof E2E_BLOG_POST];
  if (!blog) {
    return { ok: false, status: 404, error: 'Fant ikke blogginnlegget.' };
  }

  switch (input.action) {
    case 'some': {
      const channels = (['x', 'bluesky'] as const).map((channel) => {
        const key = `${input.postId}:${channel}`;
        const exists = someDrafts.has(key);
        if (!exists) {
          someDrafts.set(key, {
            postId: input.postId,
            channel,
            workflowStatus: 'til_godkjenning',
          });
        }
        return {
          channel,
          created: !exists,
          workflowStatus: 'til_godkjenning' as const,
          draftId: exists ? null : `e2e-some-${channel}-${input.postId}`,
          godkjenningUrl: '/dashboard/admin/godkjenning?type=publisering',
          adminUrl: exists
            ? null
            : `/dashboard/admin/publiseringsstudio?fane=some&utkast=e2e-some-${channel}-${input.postId}`,
          message: exists ? 'SoMe-utkastet finnes allerede.' : 'SoMe-utkast lagt i utkastkøen.',
        };
      });
      return { ok: true, result: { ok: true, action: 'some', channels } };
    }
    case 'shlink': {
      const existing = shlinkBySlug.get(blog.slug);
      if (existing) {
        return {
          ok: true,
          result: {
            ok: true,
            action: 'shlink',
            created: false,
            longUrl: `https://www.folkets-meninger.no/blogg/${encodeURIComponent(blog.slug)}`,
            shortUrl: existing.shortUrl,
            message: 'Fant eksisterende kortlenke.',
          },
        };
      }
      const shortUrl = `https://l.fm.test/${blog.slug.slice(0, 8)}`;
      shlinkBySlug.set(blog.slug, { slug: blog.slug, shortUrl });
      return {
        ok: true,
        result: {
          ok: true,
          action: 'shlink',
          created: true,
          longUrl: `https://www.folkets-meninger.no/blogg/${encodeURIComponent(blog.slug)}`,
          shortUrl,
          message: 'Kortlenke opprettet.',
        },
      };
    }
    case 'newsletter': {
      if (blog.cmsStatus !== 'published') {
        return {
          ok: true,
          result: {
            ok: true,
            action: 'newsletter',
            created: false,
            deferred: true,
            adminUrl: null,
            message: BLOG_NEWSLETTER_DEFER_NOT_PUBLISHED_MESSAGE,
          },
        };
      }

      if (!openWeeklyNewsletter) {
        return {
          ok: true,
          result: {
            ok: true,
            action: 'newsletter',
            created: false,
            deferred: true,
            adminUrl: null,
            message: BLOG_NEWSLETTER_DEFER_NO_OPEN_DRAFT_MESSAGE,
          },
        };
      }

      const itemId = `blog:${input.postId}`;
      const already = openWeeklyNewsletter.itemIds.has(itemId);
      if (!already) {
        openWeeklyNewsletter.itemIds.add(itemId);
      }
      const draftId = openWeeklyNewsletter.draftId;
      return {
        ok: true,
        result: {
          ok: true,
          action: 'newsletter',
          created: false,
          deferred: false,
          workflowStatus: 'til_godkjenning',
          draftId,
          godkjenningUrl: '/dashboard/admin/godkjenning?type=publisering',
          adminUrl: `/dashboard/admin/publiseringsstudio?fane=nyhetsbrev&utkast=${draftId}`,
          message: already
            ? 'Blogginnlegget ligger allerede i nyhetsbrevutkastet.'
            : 'Blogginnlegg lagt til i nyhetsbrevutkastet.',
        },
      };
    }
    default: {
      const _exhaustive: never = input.action;
      return _exhaustive;
    }
  }
}