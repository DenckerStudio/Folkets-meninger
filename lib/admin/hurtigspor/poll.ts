import { parseLovdataRssXml, LOVDATA_LOVTIDEND_RSS_URL } from '@/lib/admin/hurtigspor/parsers/lovdata-rss';
import {
  parseRegjeringenRssXml,
  REGJERINGEN_JD_PRESS_RSS_URL,
} from '@/lib/admin/hurtigspor/parsers/regjeringen-rss';
import type { HurtigsporSourceDocument, HurtigsporSourceKind } from '@/lib/admin/hurtigspor/types';
import {
  insertDetectedHurtigsporItem,
  loadHurtigsporSettings,
  processHurtigsporItemThroughPipeline,
} from '@/lib/admin/hurtigspor/service';
import {
  matchMediaBenchmarksFromRss,
  titleKeywordsForBenchmark,
  VG_RSS_URL,
  NRK_RSS_URL,
} from '@/lib/admin/hurtigspor/media-lag';
import { pollStortingetSyncSnapshots } from '@/lib/admin/hurtigspor/poll-stortinget';
import { getServiceSupabase } from '@/lib/supabase';

export type HurtigsporPollDeps = {
  fetchImpl?: typeof fetch;
};

export type HurtigsporPollResult = {
  detected: number;
  processed: number;
  skipped: number;
};

const SOURCE_URLS: Record<HurtigsporSourceKind, string> = {
  regjeringen_rss: REGJERINGEN_JD_PRESS_RSS_URL,
  lovdata: LOVDATA_LOVTIDEND_RSS_URL,
  stortinget: '',
};

export async function runHurtigsporPoll(
  deps: HurtigsporPollDeps = {},
): Promise<HurtigsporPollResult> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const settings = await loadHurtigsporSettings();
  const detectedAtIso = new Date().toISOString();
  const documents: HurtigsporSourceDocument[] = [];

  if (settings.sourceAllowlist.includes('regjeringen_rss')) {
    const xml = await fetchFeedXml(SOURCE_URLS.regjeringen_rss, fetchImpl);
    if (xml) documents.push(...parseRegjeringenRssXml(xml, detectedAtIso));
  }
  if (settings.sourceAllowlist.includes('lovdata')) {
    const xml = await fetchFeedXml(SOURCE_URLS.lovdata, fetchImpl);
    if (xml) documents.push(...parseLovdataRssXml(xml, detectedAtIso));
  }
  if (settings.sourceAllowlist.includes('stortinget')) {
    const since = await readSourceCursor('stortinget');
    documents.push(...(await pollStortingetSyncSnapshots(detectedAtIso, since)));
    await writeSourceCursor('stortinget', detectedAtIso);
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
    // evaluering — valgfritt
  }

  for (const doc of documents) {
    const insert = await insertDetectedHurtigsporItem(doc);
    if (!insert.inserted || !insert.id) {
      skipped += 1;
      continue;
    }
    detected += 1;
    newIds.push(insert.id);

    const benchmarks = matchMediaBenchmarksFromRss({
      titleKeywords: titleKeywordsForBenchmark(doc.title),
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

  return { detected, processed: newIds.length, skipped };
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
    const res = await fetchImpl(url, {
      signal: AbortSignal.timeout(20_000),
      headers: { 'User-Agent': 'FolketsMeninger-Hurtigspor/1.0', Accept: 'application/rss+xml, application/xml' },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}