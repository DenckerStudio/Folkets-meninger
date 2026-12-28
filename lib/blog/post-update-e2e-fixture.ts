import type { BlogPostUpdatePublic } from '@/lib/blog/post-update-display';

/** Deterministisk data for Playwright — kun når `FM_BLOG_UPDATES_E2E_PAGE=1`. */
export const BLOG_POST_UPDATES_E2E_FIXTURE: {
  visible: BlogPostUpdatePublic[];
  includesDraftNote: string;
} = {
  visible: [
    {
      updateDate: '2026-12-20',
      publishedAt: '2026-12-20T10:00:00.000Z',
      bodyMarkdown:
        'Nyeste synlige oppdatering for e2e. Stortinget behandlet saken 2026-12-20 med flertall 45 mot 32 i komitéen ifølge dokumentet.',
      sources: [{ label: 'Stortinget', url: 'https://www.stortinget.no/' }],
    },
    {
      updateDate: '2026-12-10',
      publishedAt: '2026-12-10T10:00:00.000Z',
      bodyMarkdown:
        'Eldre synlig oppdatering for e2e. Komitéen holdt høring 2026-12-10 om samme sak med videre merknader fra partiene.',
    },
  ],
  includesDraftNote: 'Skjult utkast-tekst-e2e-må-ikke-vises',
};