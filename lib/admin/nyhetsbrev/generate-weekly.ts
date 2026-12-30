import 'server-only';

import { normalizeWeeklyNewsletterWeekFingerprint } from '@/lib/admin/publishing-studio/newsletter-week';
import { notifyAdmin } from '@/lib/admin/notifications/notify';
import {
  buildBlocksFromItems,
  buildNewsletterItemsFromPicks,
  selectBlogPostsForNewsletter,
  selectPollsForNewsletter,
  selectStortingSakerForNewsletter,
} from '@/lib/admin/nyhetsbrev/select-content';
import {
  loadNyhetsbrevBlogPicks,
  loadNyhetsbrevPollPicks,
  loadNyhetsbrevStortingPicks,
  loadNyhetsbrevStats,
} from '@/lib/admin/nyhetsbrev/load-sources';
import { verifyNyhetsbrevItemLinks, nyhetsbrevLinkChecksBlocking } from '@/lib/admin/nyhetsbrev/link-check';
import { collectItemTitlesForIntro, draftNyhetsbrevIntroText } from '@/lib/admin/nyhetsbrev/intro-llm';
import { buildNyhetsbrevWeekWindow } from '@/lib/admin/nyhetsbrev/window';
import { defaultNyhetsbrevSubject, renderNyhetsbrevBodyHtml } from '@/lib/admin/nyhetsbrev/build-html';
import { NYHETSBREV_SCHEMA_VERSION, type NyhetsbrevWeeklySources } from '@/lib/admin/nyhetsbrev/types';
import {
  findNyhetsbrevDraftByFingerprint,
  insertNyhetsbrevAutoDraft,
} from '@/lib/admin/nyhetsbrev/service';

export type GenerateWeeklyNyhetsbrevResult =
  | { status: 'created'; draftId: string }
  | { status: 'duplicate'; draftId: string }
  | { status: 'skipped'; reason: string }
  | { status: 'error'; error: string };

export async function generateWeeklyNyhetsbrevDraft(now = new Date()): Promise<GenerateWeeklyNyhetsbrevResult> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { status: 'error', error: 'Supabase service role mangler.' };
  }

  const window = buildNyhetsbrevWeekWindow(now);
  const fingerprint = normalizeWeeklyNewsletterWeekFingerprint(window.weekKey);
  if (!fingerprint) {
    return { status: 'error', error: 'Kunne ikke bygge ukenøkkel.' };
  }

  const existing = await findNyhetsbrevDraftByFingerprint(fingerprint);
  if (existing) {
    return { status: 'duplicate', draftId: existing.id };
  }

  const [blogsRaw, pollsRaw, sakerRaw, stats] = await Promise.all([
    loadNyhetsbrevBlogPicks(window),
    loadNyhetsbrevPollPicks(window),
    loadNyhetsbrevStortingPicks(now),
    loadNyhetsbrevStats(window),
  ]);

  const blogs = selectBlogPostsForNewsletter(blogsRaw, window);
  const polls = selectPollsForNewsletter(pollsRaw, window);
  const saker = selectStortingSakerForNewsletter(sakerRaw);

  let items = buildNewsletterItemsFromPicks({ blogs, polls, saker, stats });
  const linkChecks = await verifyNyhetsbrevItemLinks(items);
  const broken = nyhetsbrevLinkChecksBlocking(linkChecks);
  if (broken.length > 0) {
    const brokenIds = new Set(broken.map((row) => row.itemId));
    items = items.filter((item) => item.kind === 'stats' || !brokenIds.has(item.id));
  }

  if (items.filter((item) => item.kind !== 'stats').length === 0) {
    return { status: 'skipped', reason: 'Ingen verifiserte lenker å ta med i utkastet.' };
  }

  const blocks = buildBlocksFromItems(items);
  const intro = await draftNyhetsbrevIntroText({
    windowLabel: window.label,
    stats,
    itemTitles: collectItemTitlesForIntro(items),
  });

  const weeklySources: NyhetsbrevWeeklySources = {
    schemaVersion: NYHETSBREV_SCHEMA_VERSION,
    windowStartIso: window.start.toISOString(),
    windowEndIso: window.end.toISOString(),
    windowLabel: window.label,
    blocks,
    stats,
    introSource: intro.source,
    generator: 'fm-admin-weekly-auto',
  };

  const subject = defaultNyhetsbrevSubject(window.label);
  const bodyHtml = renderNyhetsbrevBodyHtml({
    introText: intro.text,
    blocks,
    items,
  });

  const saved = await insertNyhetsbrevAutoDraft({
    fingerprint,
    draftName: `Ukentlig nyhetsbrev ${window.label}`,
    subject,
    preheader: `Oppsummering for ${window.label}`,
    introText: intro.text,
    bodyHtml,
    items,
    weeklySources,
    internalFactReceipt: {
      stats,
      linkChecks,
      generatedAt: now.toISOString(),
    },
  });

  if (!saved.ok) {
    return { status: 'error', error: saved.error ?? 'Kunne ikke lagre utkast.' };
  }

  await notifyAdmin({
    type: 'newsletter',
    severity: 'warning',
    title: 'Nyhetsbrev klar for godkjenning',
    body: 'Ukentlig nyhetsbrev-utkast venter på godkjenning i admin.',
    url: `/nyhetsbrev/${saved.draftId}`,
  });

  return { status: 'created', draftId: saved.draftId };
}