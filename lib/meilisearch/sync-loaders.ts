import 'server-only';

import { listPublishedBlogPosts } from '@/lib/blog/service';
import {
  mapBlogPostToMeiliDocument,
  mapSporsmalToMeiliDocument,
  mapStortingetHoringToMeiliDocument,
  mapStortingetIssueToMeiliDocument,
} from '@/lib/meilisearch/map-documents';
import {
  mapPoliticianMediaAppearanceToMeiliDocument,
  type PoliticianMediaMeiliRow,
} from '@/lib/meilisearch/map-politician-media';
import {
  loadPartyPromiseMeiliDocumentsFromSupabase,
  loadTableRowsById,
} from '@/lib/meilisearch/sync-supabase-table-load';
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

  return loadPartyPromiseMeiliDocumentsFromSupabase(getServiceSupabase());
}

export async function loadPoliticianMediaMeiliDocuments(): Promise<MeiliCrossSearchDocument[]> {
  if (!hasServiceSupabase()) return [];

  const names = await buildPoliticianNameMap();
  const service = getServiceSupabase();
  const { rows, error } = await loadTableRowsById<PoliticianMediaMeiliRow>(
    service,
    'politician_media_appearances',
    'id, politician_id, source, episode_title, air_date, topic, summary_stance, source_url',
  );

  if (error && rows.length === 0) {
    console.warn('[meilisearch] politician_media_appearances load failed', error?.message);
    return [];
  }

  if (error) {
    console.warn(
      '[meilisearch] politician_media_appearances load partial after error',
      error?.message,
    );
  }

  return rows.map((row) =>
    mapPoliticianMediaAppearanceToMeiliDocument(row, names.get(row.politician_id) ?? null),
  );
}

export async function loadSporsmalMeiliDocuments(): Promise<MeiliCrossSearchDocument[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { rows, error } = await loadTableRowsById<{
    id: string;
    title: string | null;
    question_text: string | null;
    datert_dato: string | null;
    sporsmal_fra_navn: string | null;
  }>(
    service,
    'stortinget_sporsmal',
    'id, title, question_text, datert_dato, sporsmal_fra_navn',
  );

  if (error && rows.length === 0) {
    console.warn('[meilisearch] stortinget_sporsmal load failed', error?.message);
    return [];
  }

  if (error) {
    console.warn('[meilisearch] stortinget_sporsmal load partial after error', error?.message);
  }

  return rows.map((row) =>
    mapSporsmalToMeiliDocument({
      id: row.id,
      title: typeof row.title === 'string' ? row.title : '',
      question_text: row.question_text,
      datert_dato: row.datert_dato,
      sporsmal_fra_navn: row.sporsmal_fra_navn,
    }),
  );
}

export async function loadSakMeiliDocuments(): Promise<MeiliCrossSearchDocument[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { rows, error } = await loadTableRowsById<{ id: string | number; title: string | null }>(
    service,
    'stortinget_issues',
    'id, title',
  );

  if (error && rows.length === 0) {
    console.warn('[meilisearch] stortinget_issues load failed', error?.message);
    return [];
  }

  if (error) {
    console.warn('[meilisearch] stortinget_issues load partial after error', error?.message);
  }

  return rows.map((row) =>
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
  const { rows, error } = await loadTableRowsById<{
    id: string | number;
    tittel: string | null;
    detail_json: unknown;
  }>(service, 'stortinget_hearings', 'id, tittel, detail_json');

  if (error && rows.length === 0) {
    console.warn('[meilisearch] stortinget_hearings load failed', error?.message);
    return [];
  }

  if (error) {
    console.warn('[meilisearch] stortinget_hearings load partial after error', error?.message);
  }

  const docs: MeiliCrossSearchDocument[] = [];
  for (const row of rows) {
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