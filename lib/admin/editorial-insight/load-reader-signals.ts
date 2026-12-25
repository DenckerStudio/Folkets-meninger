import 'server-only';

import { listSiteFeedbackForAdmin } from '@/lib/admin/site-feedback/service';
import type { EditorialInsightReaderSignal } from '@/lib/admin/editorial-insight/types';

const MAX_SIGNALS = 24;

function anonymizeExcerpt(message: string): string {
  const cleaned = message
    .replace(/[<>]/g, '')
    .replace(/\S+@\S+\.\S+/g, '[e-post]')
    .replace(/\b\d{8,}\b/g, '[nummer]')
    .trim();
  if (cleaned.length <= 160) return cleaned;
  return `${cleaned.slice(0, 157).trim()}…`;
}

export async function loadAnonymizedReaderSignals(): Promise<EditorialInsightReaderSignal[]> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return [];

  try {
    const page = await listSiteFeedbackForAdmin({
      page: 1,
      pageSize: 40,
      status: 'ny',
    });
    const signals: EditorialInsightReaderSignal[] = [];
    for (const row of page.items) {
      const excerpt = anonymizeExcerpt(row.message);
      if (!excerpt) continue;
      signals.push({
        id: `innspill:${row.id}`,
        source: 'innspill',
        label: excerpt,
        hits: 1,
        pagePath: row.page_path,
      });
      if (signals.length >= MAX_SIGNALS) break;
    }
    return signals;
  } catch (error) {
    console.error('[editorial-insight] reader signals', error);
    return [];
  }
}