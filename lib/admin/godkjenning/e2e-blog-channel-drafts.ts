import type { BlogApprovalChannelAction } from '@/lib/admin/blog-approval-channel-draft-source';

type E2eSomeRecord = {
  postId: string;
  channel: 'x' | 'bluesky';
  workflowStatus: 'til_godkjenning';
};

type E2eNewsletterRecord = {
  postId: string;
  workflowStatus: 'til_godkjenning';
  itemId: string;
};

type E2eShlinkRecord = {
  slug: string;
  shortUrl: string;
};

const someDrafts = new Map<string, E2eSomeRecord>();
let newsletterTarget: E2eNewsletterRecord | null = null;
const shlinkBySlug = new Map<string, E2eShlinkRecord>();

export function e2eResetBlogChannelDrafts(): void {
  someDrafts.clear();
  newsletterTarget = null;
  shlinkBySlug.clear();
}

const E2E_BLOG_POST = {
  '900002': { slug: 'e2e-bloggutkast', title: 'E2E bloggutkast' },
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
      const itemId = `blog:${blog.slug}`;
      if (newsletterTarget?.itemId === itemId) {
        return {
          ok: true,
          result: {
            ok: true,
            action: 'newsletter',
            created: false,
            workflowStatus: 'til_godkjenning',
            draftId: 'e2e-newsletter-open',
            godkjenningUrl: '/dashboard/admin/godkjenning?type=publisering',
            adminUrl: '/dashboard/admin/publiseringsstudio?fane=nyhetsbrev&utkast=e2e-newsletter-open',
            message: 'Blogginnlegget ligger allerede i nyhetsbrevutkastet.',
          },
        };
      }
      newsletterTarget = {
        postId: input.postId,
        workflowStatus: 'til_godkjenning',
        itemId,
      };
      return {
        ok: true,
        result: {
          ok: true,
          action: 'newsletter',
          created: true,
          workflowStatus: 'til_godkjenning',
          draftId: 'e2e-newsletter-open',
          godkjenningUrl: '/dashboard/admin/godkjenning?type=publisering',
          adminUrl: '/dashboard/admin/publiseringsstudio?fane=nyhetsbrev&utkast=e2e-newsletter-open',
          message: 'Nytt nyhetsbrevutkast lagt i utkastkøen.',
        },
      };
    }
    default: {
      const _exhaustive: never = input.action;
      return _exhaustive;
    }
  }
}