import { adminCommandHindsightMemoryHref } from '@/lib/admin/command-search/hindsight-href';
import { recallHindsightMemories } from '@/lib/admin/hindsight/hindsight-admin-client';
import {
  ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP,
  type AdminCommandSearchHit,
  type AdminCommandSearchSourceError,
} from '@/lib/admin/command-search/types';

function memoryTitle(text: string): string {
  const line = text.trim().split('\n')[0]?.trim() ?? '';
  if (line.length <= 96) return line || 'Hindsight-minne';
  return `${line.slice(0, 93)}…`;
}

export async function searchAdminCommandHindsight(
  query: string,
): Promise<{ hits: AdminCommandSearchHit[]; error: AdminCommandSearchSourceError | null }> {
  const recall = await recallHindsightMemories(query);

  if (!recall.ok) {
    return {
      hits: [],
      error: {
        source: 'hindsight',
        message: recall.error,
      },
    };
  }

  const hits = recall.results.slice(0, ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP).map(
    (row): AdminCommandSearchHit => ({
      id: `minne:${row.id}`,
      group: 'minne',
      title: memoryTitle(row.text),
      subtitle: row.documentId ? `Dokument ${row.documentId}` : 'AI-minne',
      href: adminCommandHindsightMemoryHref({
        memoryId: row.id,
        text: row.text,
        documentId: row.documentId,
      }),
    }),
  );

  return { hits, error: null };
}