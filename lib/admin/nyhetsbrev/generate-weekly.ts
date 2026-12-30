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
import { NyhetsbrevSourceLoadError } from '@/lib/admin/nyhetsbrev/load-errors';
import { verifyNyhetsbrevItemLinks, nyhetsbrevLinkChecksBlocking } from '@/lib/admin/nyhetsbrev/link-check';
import { collectItemTitlesForIntro, draftNyhetsbrevIntroText } from '@/lib/admin/nyhetsbrev/intro-llm';
import { guardNyhetsbrevIntroText } from '@/lib/admin/nyhetsbrev/intro-guard';
import { buildNyhetsbrevWeekWindow, nyhetsbrevGenerationFridayInstant } from '@/lib/admin/nyhetsbrev/window';
import {
  defaultNyhetsbrevSubject,
  NYHETSBREV_EMPTY_SECTIONS_WARNING,
  nyhetsbrevHasAnyRenderableContentSection,
  renderNyhetsbrevBodyHtml,
} from '@/lib/admin/nyhetsbrev/build-html';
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
  const generationFriday = nyhetsbrevGenerationFridayInstant(now);
  const fingerprint = normalizeWeeklyNewsletterWeekFingerprint(window.weekKey);
  if (!fingerprint) {
    return { status: 'error', error: 'Kunne ikke bygge ukenøkkel.' };
  }

  const existing = await findNyhetsbrevDraftByFingerprint(fingerprint);
  if (existing.status === 'error') {
    return { status: 'error', error: existing.error };
  }
  if (existing.status === 'found') {
    return { status: 'duplicate', draftId: existing.row.id };
  }

  const sourceWarnings: string[] = [];
  let blogsRaw: Awaited<ReturnType<typeof loadNyhetsbrevBlogPicks>>;
  let pollsRaw: Awaited<ReturnType<typeof loadNyhetsbrevPollPicks>>;
  let sakerRaw: Awaited<ReturnType<typeof loadNyhetsbrevStortingPicks>>;
  let stats: Awaited<ReturnType<typeof loadNyhetsbrevStats>>;

  try {
    [blogsRaw, pollsRaw, sakerRaw, stats] = await Promise.all([
      loadNyhetsbrevBlogPicks(window),
      loadNyhetsbrevPollPicks(window),
      loadNyhetsbrevStortingPicks(window, now),
      loadNyhetsbrevStats(window),
    ]);
  } catch (err) {
    if (err instanceof NyhetsbrevSourceLoadError) {
      return { status: 'error', error: err.message };
    }
    return { status: 'error', error: 'Kunne ikke laste innhold til nyhetsbrev.' };
  }

  const blogs = selectBlogPostsForNewsletter(blogsRaw, window);
  const polls = selectPollsForNewsletter(pollsRaw, window);
  const saker = selectStortingSakerForNewsletter(sakerRaw);

  let items = buildNewsletterItemsFromPicks({ blogs, polls, saker, stats });
  const linkChecks = await verifyNyhetsbrevItemLinks(items);
  const broken = nyhetsbrevLinkChecksBlocking(linkChecks);
  if (broken.length > 0) {
    const brokenIds = new Set(broken.map((row) => row.itemId));
    items = items.filter((item) => item.kind === 'stats' || !brokenIds.has(item.id));
    sourceWarnings.push(`${broken.length} element(er) droppet pga. ødelagte lenker.`);
  }

  if (items.filter((item) => item.kind !== 'stats').length === 0) {
    return { status: 'skipped', reason: 'Ingen verifiserte lenker å ta med i utkastet.' };
  }

  const blocks = buildBlocksFromItems(items);
  if (!nyhetsbrevHasAnyRenderableContentSection(blocks, items)) {
    sourceWarnings.push(NYHETSBREV_EMPTY_SECTIONS_WARNING);
  }
  const introDraft = await draftNyhetsbrevIntroText({
    windowLabel: window.label,
    stats,
    itemTitles: collectItemTitlesForIntro(items),
  });

  const introGuard = guardNyhetsbrevIntroText({
    text: introDraft.text,
    stats,
    allowedNumbers: [],
  });
  const introText = introGuard.ok ? introGuard.text : '';
  if (!introGuard.ok) {
    sourceWarnings.push('AI-innledning ble fjernet fordi den ikke passerte faktasjekk.');
  }

  const weeklySources: NyhetsbrevWeeklySources = {
    schemaVersion: NYHETSBREV_SCHEMA_VERSION,
    windowStartIso: window.start.toISOString(),
    windowEndIso: window.end.toISOString(),
    windowLabel: window.label,
    generationFridayIso: generationFriday.toISOString(),
    blocks,
    stats,
    introSource: introGuard.ok && introText ? introDraft.source : 'none',
    generator: 'fm-admin-weekly-auto',
    sourceWarnings: sourceWarnings.length > 0 ? sourceWarnings : undefined,
  };

  const subject = defaultNyhetsbrevSubject(window.label);
  const bodyHtml = renderNyhetsbrevBodyHtml({
    introText,
    blocks,
    items,
  });

  const saved = await insertNyhetsbrevAutoDraft({
    fingerprint,
    draftName: `Ukentlig nyhetsbrev ${window.label}`,
    subject,
    preheader: `Oppsummering for ${window.label}`,
    introText,
    bodyHtml,
    items,
    weeklySources,
    internalFactReceipt: {
      stats,
      linkChecks,
      generatedAt: now.toISOString(),
      sourceWarnings,
    },
  });

  if (!saved.ok) {
    if (saved.duplicate && saved.draftId) {
      return { status: 'duplicate', draftId: saved.draftId };
    }
    if (saved.duplicate) {
      return { status: 'error', error: 'Utkast for denne uken finnes allerede.' };
    }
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