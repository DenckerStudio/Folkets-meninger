import 'server-only';

import { listPublishedBlogPosts } from '@/lib/blog/service';
import {
  mapBlogPostToMeiliDocument,
  mapSporsmalToMeiliDocument,
  mapStortingetHoringToMeiliDocument,
  mapStortingetIssueToMeiliDocument,
} from '@/lib/meilisearch/map-documents';
import {
  mapPartyPromiseToMeiliDocument,
  type PartyPromiseMeiliRow,
} from '@/lib/meilisearch/map-party-promise';
import {
  mapPoliticianMediaAppearanceToMeiliDocument,
  type PoliticianMediaMeiliRow,
} from '@/lib/meilisearch/map-politician-media';
import type { MeiliCrossSearchDocument, MeiliCrossSearchKind } from '@/lib/meilisearch/types';
import { getPolitikereOversikt } from '@/lib/politikere-oversikt-load';
import { getServiceSupabase } from '@/lib/supabase';
import type { StortingetHoring } from '@/lib/stortinget-horinger';

function horingTitleFromDetail(detail: StortingetHoring, fallbackTittel: string | null): string {
  const sak = detail.horing_sak_info_liste?.[0];
  const fromSak = sak?.sak_korttittel?.trim() || sak?.sak_tittel?.trim();
  if (fromSak) return fromSak;
  const status = detail.status_info_tekst?.trim();
  if (status) return status;
  const tableTitle = fallbackTittel?.trim();
  if (tableTitle) return tableTitle;
  return `Høring ${detail.id}`;
}

function hasServiceSupabase(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

async function buildPoliticianNameMap(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const roster = await getPolitikereOversikt();
    for (const rep of roster) {
      const name = `${rep.fornavn ?? ''} ${rep.etternavn ?? ''}`.trim();
      if (name) {
        map.set(String(rep.id), name);
      }
    }
  } catch {
    // Navn er valgfritt for indeks.
  }
  return map;
}

export async function loadPartyPromiseMeiliDocuments(): Promise<MeiliCrossSearchDocument[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('party_promises')
    .select(
      'id, party_code, party_name, period, program_title, source_url, chapter, topic_tags, promise_text, summary, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(5000);

  if (error || !data) {
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
    if (code !== '42P01') {
      console.warn('[meilisearch] party_promises load failed', error?.message);
    }
    return [];
  }

  return (data as PartyPromiseMeiliRow[]).map((row) =>
    mapPartyPromiseToMeiliDocument({
      ...row,
      topic_tags: Array.isArray(row.topic_tags)
        ? row.topic_tags.filter((t): t is string => typeof t === 'string')
        : [],
      chapter: row.chapter ?? null,
      summary: row.summary ?? null,
    }),
  );
}

export async function loadPoliticianMediaMeiliDocuments(): Promise<MeiliCrossSearchDocument[]> {
  if (!hasServiceSupabase()) return [];

  const names = await buildPoliticianNameMap();
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('politician_media_appearances')
    .select(
      'id, politician_id, source, episode_title, air_date, topic, summary_stance, source_url',
    )
    .order('air_date', { ascending: false })
    .limit(5000);

  if (error || !data) {
    console.warn('[meilisearch] politician_media_appearances load failed', error?.message);
    return [];
  }

  return (data as PoliticianMediaMeiliRow[]).map((row) =>
    mapPoliticianMediaAppearanceToMeiliDocument(row, names.get(row.politician_id) ?? null),
  );
}

export async function loadSporsmalMeiliDocuments(): Promise<MeiliCrossSearchDocument[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('stortinget_sporsmal')
    .select('id, title, question_text, datert_dato, sporsmal_fra_navn')
    .order('datert_dato', { ascending: false, nullsFirst: false })
    .limit(3000);

  if (error || !data) {
    console.warn('[meilisearch] stortinget_sporsmal load failed', error?.message);
    return [];
  }

  return data.map((row) => mapSporsmalToMeiliDocument(row));
}

export async function loadSakMeiliDocuments(): Promise<MeiliCrossSearchDocument[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('stortinget_issues')
    .select('id, title')
    .order('last_synced_at', { ascending: false, nullsFirst: false })
    .limit(4000);

  if (error || !data) {
    console.warn('[meilisearch] stortinget_issues load failed', error?.message);
    return [];
  }

  return data.map((row) =>
    mapStortingetIssueToMeiliDocument({
      id: String(row.id),
      title: typeof row.title === 'string' ? row.title : null,
      korttittel: null,
    }),
  );
}

export async function loadHoringMeiliDocuments(): Promise<MeiliCrossSearchDocument[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('stortinget_hearings')
    .select('id, tittel, detail_json')
    .order('innspillsfrist', { ascending: false, nullsFirst: false })
    .limit(1500);

  if (error || !data) {
    console.warn('[meilisearch] stortinget_hearings load failed', error?.message);
    return [];
  }

  const docs: MeiliCrossSearchDocument[] = [];
  for (const row of data) {
    const detail = row.detail_json as StortingetHoring | null;
    if (detail && typeof detail === 'object' && 'id' in detail) {
      const typed = detail as StortingetHoring;
      docs.push(
        mapStortingetHoringToMeiliDocument({
          id: String(typed.id),
          title: horingTitleFromDetail(typed, typeof row.tittel === 'string' ? row.tittel : null),
          undertittel: typed.komite?.navn ?? null,
        }),
      );
      continue;
    }
    docs.push(
      mapStortingetHoringToMeiliDocument({
        id: String(row.id),
        title: typeof row.tittel === 'string' ? row.tittel : null,
        undertittel: null,
      }),
    );
  }
  return docs;
}

export async function loadBloggMeiliDocuments(): Promise<MeiliCrossSearchDocument[]> {
  try {
    const posts = await listPublishedBlogPosts(200);
    return posts.map((post) =>
      mapBlogPostToMeiliDocument({
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        publishedAt: post.published_at,
      }),
    );
  } catch {
    return [];
  }
}

const KIND_LOADERS: Record<MeiliCrossSearchKind, () => Promise<MeiliCrossSearchDocument[]>> = {
  politiker_media: loadPoliticianMediaMeiliDocuments,
  party_promise: loadPartyPromiseMeiliDocuments,
  sporsmal: loadSporsmalMeiliDocuments,
  sak: loadSakMeiliDocuments,
  horing: loadHoringMeiliDocuments,
  blogg: loadBloggMeiliDocuments,
};

export async function loadMeiliDocumentsForKinds(
  kinds: readonly MeiliCrossSearchKind[],
): Promise<MeiliCrossSearchDocument[]> {
  const docs: MeiliCrossSearchDocument[] = [];
  for (const kind of kinds) {
    const loader = KIND_LOADERS[kind];
    if (!loader) continue;
    const rows = await loader();
    docs.push(...rows);
  }
  return docs;
}