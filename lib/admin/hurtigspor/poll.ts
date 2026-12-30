import {
  parseLovdataRssXml,
  LOVDATA_RSS_URLS,
} from '@/lib/admin/hurtigspor/parsers/lovdata-rss';
import {
  buildRegjeringenSourceDocument,
  classifyRegjeringenPressText,
  htmlToPlainArticleText,
  parseRegjeringenRssXml,
  REGJERINGEN_JD_PRESS_RSS_URL,
} from '@/lib/admin/hurtigspor/parsers/regjeringen-rss';
import type { HurtigsporSourceDocument, HurtigsporSourceKind } from '@/lib/admin/hurtigspor/types';
import {
  insertDetectedHurtigsporItem,
  listHurtigsporItems,
  loadHurtigsporSettings,
  processHurtigsporItemThroughPipeline,
  refreshMediaBenchmarksForRecentItems,
} from '@/lib/admin/hurtigspor/service';
import {
  matchMediaBenchmarksFromRss,
  titleKeywordsForBenchmark,
  VG_RSS_URL,
  NRK_RSS_URL,
} from '@/lib/admin/hurtigspor/media-lag';
import {
  matchedDedupeSourcesForStortinget,
  pollStortingetApiDocuments,
} from '@/lib/admin/hurtigspor/poll-stortinget-api';
import { stripTrackingParamsFromSourceUrl } from '@/lib/admin/hurtigspor/source-url';
import { maybeSendShadowDigest } from '@/lib/admin/hurtigspor/digest';
import { getServiceSupabase } from '@/lib/supabase';

export type HurtigsporPollDeps = {
  fetchImpl?: typeof fetch;
};

export type HurtigsporPollResult = {
  detected: number;
  processed: number;
  skipped: number;
};

const MAX_REGJERINGEN_PAGES = 25;

export async function runHurtigsporPoll(
  deps: HurtigsporPollDeps = {},
): Promise<HurtigsporPollResult> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const settings = await loadHurtigsporSettings();
  if (settings.killSwitch) {
    return { detected: 0, processed: 0, skipped: 0 };
  }

  const detectedAtIso = new Date().toISOString();
  const documents: HurtigsporSourceDocument[] = [];

  if (settings.sourceAllowlist.includes('regjeringen_rss')) {
    documents.push(...(await discoverRegjeringenDocuments(detectedAtIso, fetchImpl)));
  }
  if (settings.sourceAllowlist.includes('lovdata')) {
    for (const url of LOVDATA_RSS_URLS) {
      const xml = await fetchFeedXml(url, fetchImpl);
      if (xml) documents.push(...parseLovdataRssXml(xml, detectedAtIso));
    }
  }
  if (settings.sourceAllowlist.includes('stortinget')) {
    const cursor = await readSourceCursor('stortinget');
    const polled = await pollStortingetApiDocuments(detectedAtIso, cursor);
    documents.push(...polled);
    const cursorNum = cursor ? Number.parseInt(cursor, 10) : 0;
    let maxId = Number.isFinite(cursorNum) ? cursorNum : 0;
    for (const doc of polled) {
      const id = Number.parseInt(doc.facts.stortingSakId ?? '', 10);
      if (Number.isFinite(id)) maxId = Math.max(maxId, id);
    }
    if (maxId > 0) await writeSourceCursor('stortinget', String(maxId));
  }

  let detected = 0;
  let skipped = 0;
  const newIds: string[] = [];

  let vgXml: string | undefined;
  let nrkXml: string | undefined;
  try {
    vgXml = (await fetchFeedXml(VG_RSS_URL, fetchImpl)) ?? undefined;
    nrkXml = (await fetchFeedXml(NRK_RSS_URL, fetchImpl)) ?? undefined;
  } catch {
    // valgfritt
  }

  for (const doc of documents) {
    const insert = await insertDetectedHurtigsporItem(doc, {
      matchedDedupeSources:
        doc.sourceKind === 'stortinget'
          ? matchedDedupeSourcesForStortinget(doc.eventKind)
          : [],
    });
    if (!insert.inserted || !insert.id) {
      skipped += 1;
      continue;
    }
    detected += 1;
    newIds.push(insert.id);

    const benchmarks = matchMediaBenchmarksFromRss({
      titleKeywords: titleKeywordsForBenchmark(doc.title),
      sourceTitle: doc.title,
      vgXml,
      nrkXml,
    });
    if (benchmarks.length > 0) {
      const service = getServiceSupabase();
      await service.from('hurtigspor_items').update({ media_benchmarks: benchmarks }).eq('id', insert.id);
    }
  }

  for (const id of newIds) {
    await processHurtigsporItemThroughPipeline(id, { fetchImpl });
  }

  await refreshMediaBenchmarksForRecentItems({ fetchImpl, vgXml, nrkXml });

  const listed = await listHurtigsporItems(120);
  await maybeSendShadowDigest({
    settings,
    items: listed.items,
    patchLastDigest: async (day) => {
      const service = getServiceSupabase();
      await service.from('hurtigspor_settings').update({ last_digest_notified_on: day }).eq('id', 1);
    },
  });

  return { detected, processed: newIds.length, skipped };
}

async function discoverRegjeringenDocuments(
  detectedAtIso: string,
  fetchImpl: typeof fetch,
): Promise<HurtigsporSourceDocument[]> {
  const xml = await fetchFeedXml(REGJERINGEN_JD_PRESS_RSS_URL, fetchImpl);
  if (!xml) return [];
  const links = parseRegjeringenRssXml(xml, detectedAtIso);
  const out: HurtigsporSourceDocument[] = [];

  for (const entry of links.slice(0, MAX_REGJERINGEN_PAGES)) {
    const html = await fetchPageHtml(entry.link, fetchImpl);
    if (!html) continue;
    const pageText = htmlToPlainArticleText(html);
    const bodyText = `${entry.title}\n\n${pageText}`;
    const eventKind = classifyRegjeringenPressText(entry.title, pageText);
    if (!eventKind) continue;
    out.push(
      buildRegjeringenSourceDocument({
        title: entry.title,
        sourceUrl: stripTrackingParamsFromSourceUrl(entry.link),
        bodyText,
        publishedAtIso: entry.pubDate ?? extractPublishedIsoFromPage(pageText),
        detectedAtIso,
        eventKind,
      }),
    );
  }
  return out;
}

function extractPublishedIsoFromPage(text: string): string | null {
  const m = text.match(/\b(\d{1,2})\.(\d{1,2})\.(20\d{2})\b/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const d = new Date(Date.UTC(year, month - 1, day, 8, 0, 0));
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

async function readSourceCursor(key: string): Promise<string | null> {
  const service = getServiceSupabase();
  const { data } = await service
    .from('hurtigspor_source_cursors')
    .select('cursor_value')
    .eq('source_key', key)
    .maybeSingle();
  return typeof data?.cursor_value === 'string' ? data.cursor_value : null;
}

async function writeSourceCursor(key: string, value: string): Promise<void> {
  const service = getServiceSupabase();
  await service.from('hurtigspor_source_cursors').upsert({
    source_key: key,
    cursor_value: value,
    last_polled_at: new Date().toISOString(),
  });
}

async function fetchFeedXml(url: string, fetchImpl: typeof fetch): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetchImpl(url, { cache: 'no-store', signal: AbortSignal.timeout(25_000) });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function fetchPageHtml(url: string, fetchImpl: typeof fetch): Promise<string | null> {
  try {
    const res = await fetchImpl(url, { cache: 'no-store', signal: AbortSignal.timeout(25_000) });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}