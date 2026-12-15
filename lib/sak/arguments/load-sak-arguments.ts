import { postgrestErrorCode } from '@/lib/admin/postgrest-error';
import { getServiceSupabase } from '@/lib/supabase';
import {
  buildSakArgumentsBundle,
  sakArgumentsHasContent,
} from '@/lib/sak/arguments/build-arguments';
import {
  sakItemsFromArgumentMapRows,
  type StoredArgumentMapRow,
} from '@/lib/sak/arguments/from-argument-map';
import { loadSakMerknadChunks } from '@/lib/sak/arguments/load-merknad-chunks';
import type { SakArgumentsBundle } from '@/lib/sak/arguments/types';

function isMissingTable(error: unknown): boolean {
  const code = postgrestErrorCode(error);
  return code === '42P01' || code === 'PGRST205';
}

function parseArgumentMapJson(rows: unknown): StoredArgumentMapRow[] {
  if (!Array.isArray(rows)) return [];
  const parsed: StoredArgumentMapRow[] = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const record = row as Record<string, unknown>;
    const argument = typeof record.argument === 'string' ? record.argument : '';
    if (!argument.trim()) continue;
    const sources = Array.isArray(record.sources)
      ? record.sources
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const source = item as Record<string, unknown>;
            const title = typeof source.title === 'string' ? source.title : '';
            const url = typeof source.url === 'string' ? source.url : '';
            const source_type = typeof source.source_type === 'string' ? source.source_type : '';
            if (!title.trim() || !url.trim() || !source_type.trim()) return null;
            return { title, url, source_type };
          })
          .filter((item): item is { title: string; url: string; source_type: string } => item !== null)
      : undefined;

    parsed.push({
      argument,
      count: typeof record.count === 'number' ? record.count : undefined,
      innlegg_count: typeof record.innlegg_count === 'number' ? record.innlegg_count : undefined,
      sources,
    });
  }
  return parsed;
}

async function loadLatestArgumentMapRows(
  sakId: string,
): Promise<{ for: StoredArgumentMapRow[]; against: StoredArgumentMapRow[] }> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('research_argument_maps')
    .select('arguments_for, arguments_against')
    .eq('issue_id', sakId)
    .order('week_start', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error)) {
      return { for: [], against: [] };
    }
    throw error;
  }

  if (!data || typeof data !== 'object') {
    return { for: [], against: [] };
  }

  const record = data as Record<string, unknown>;
  return {
    for: parseArgumentMapJson(record.arguments_for),
    against: parseArgumentMapJson(record.arguments_against),
  };
}

export async function loadSakArgumentsBundle(sakId: string): Promise<SakArgumentsBundle> {
  const [merknadChunks, argumentMapRows] = await Promise.all([
    loadSakMerknadChunks(sakId),
    loadLatestArgumentMapRows(sakId).catch(() => ({ for: [], against: [] })),
  ]);

  const mapForItems = sakItemsFromArgumentMapRows('for', argumentMapRows.for);
  const mapMotItems = sakItemsFromArgumentMapRows('mot', argumentMapRows.against);

  return buildSakArgumentsBundle({
    sakId,
    merknadChunks,
    mapForItems,
    mapMotItems,
  });
}

export { sakArgumentsHasContent };