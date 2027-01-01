import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { getServiceSupabase } from '@/lib/supabase';

export type WakeupReportDraftRow = {
  id: string;
  requestId: string;
  researchTopicId: string;
  tema: string;
  standpunkt: string | null;
  omfang: {
    antall_kommentarer?: number;
    poeng?: number;
    antall_trader?: number;
  };
  argumenterFor: string[];
  argumenterMot: string[];
  lovhenvisning: { tekst: string; usikker: boolean } | null;
  finnesHoringSakAvstemning: {
    finnes: boolean;
    treff: Array<{ type: string; id: string; url: string }>;
  } | null;
  etikett: string | null;
  seriousnessScore: number | null;
  webhookDispatchedAt: string | null;
  updatedAt: string;
  topicHref: string;
  detailHref: string;
};

const SELECT_ROW =
  'id, request_id, research_topic_id, tema, standpunkt, omfang, argumenter_for, argumenter_mot, lovhenvisning, finnes_horing_sak_avstemning, etikett, seriousness_score, webhook_dispatched_at, updated_at';

function parseStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
}

function parseRow(raw: Record<string, unknown>): WakeupReportDraftRow {
  const id = String(raw.id);
  const researchTopicId = String(raw.research_topic_id);
  const omfangRaw = raw.omfang;
  const omfang =
    omfangRaw && typeof omfangRaw === 'object'
      ? (omfangRaw as WakeupReportDraftRow['omfang'])
      : {};

  let lovhenvisning: WakeupReportDraftRow['lovhenvisning'] = null;
  const lovRaw = raw.lovhenvisning;
  if (lovRaw && typeof lovRaw === 'object') {
    const lov = lovRaw as Record<string, unknown>;
    if (typeof lov.tekst === 'string' && typeof lov.usikker === 'boolean') {
      lovhenvisning = { tekst: lov.tekst, usikker: lov.usikker };
    }
  }

  let finnesHoringSakAvstemning: WakeupReportDraftRow['finnesHoringSakAvstemning'] = null;
  const finnesRaw = raw.finnes_horing_sak_avstemning;
  if (finnesRaw && typeof finnesRaw === 'object') {
    const f = finnesRaw as Record<string, unknown>;
    const treff = Array.isArray(f.treff)
      ? f.treff
          .map((t) => {
            if (!t || typeof t !== 'object') return null;
            const row = t as Record<string, unknown>;
            if (
              typeof row.type === 'string' &&
              typeof row.id === 'string' &&
              typeof row.url === 'string'
            ) {
              return { type: row.type, id: row.id, url: row.url };
            }
            return null;
          })
          .filter((t): t is NonNullable<typeof t> => t !== null)
      : [];
    finnesHoringSakAvstemning = {
      finnes: Boolean(f.finnes),
      treff,
    };
  }

  const seriousness =
    typeof raw.seriousness_score === 'number' && Number.isFinite(raw.seriousness_score)
      ? raw.seriousness_score
      : null;

  return {
    id,
    requestId: String(raw.request_id),
    researchTopicId,
    tema: String(raw.tema ?? ''),
    standpunkt: typeof raw.standpunkt === 'string' ? raw.standpunkt : null,
    omfang,
    argumenterFor: parseStringArray(raw.argumenter_for),
    argumenterMot: parseStringArray(raw.argumenter_mot),
    lovhenvisning,
    finnesHoringSakAvstemning,
    etikett: typeof raw.etikett === 'string' ? raw.etikett : null,
    seriousnessScore: seriousness,
    webhookDispatchedAt:
      typeof raw.webhook_dispatched_at === 'string' ? raw.webhook_dispatched_at : null,
    updatedAt: String(raw.updated_at),
    topicHref: adminHubRoutes.data.researchTopic(researchTopicId),
    detailHref: `${adminHubRoutes.innhold.vekkerklokkeRapporter}/${encodeURIComponent(id)}`,
  };
}

export async function listWakeupReportDraftsForAdmin(options?: { throwOnReadError?: boolean }): Promise<{
  rows: WakeupReportDraftRow[];
  tableMissing: boolean;
}> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('wakeup_report_drafts')
    .select(SELECT_ROW)
    .order('updated_at', { ascending: false })
    .limit(100);

  if (error) {
    logPostgrestError('[admin/wakeup-reports] list', error);
    if (options?.throwOnReadError) throw error;
    const missing = error.code === '42P01' || error.message?.includes('does not exist');
    return { rows: [], tableMissing: missing };
  }

  const rows = (data ?? []).map((row) => parseRow(row as Record<string, unknown>));
  return { rows, tableMissing: false };
}

export async function getWakeupReportDraftForAdmin(
  id: string,
): Promise<{ row: WakeupReportDraftRow | null; tableMissing: boolean }> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('wakeup_report_drafts')
    .select(SELECT_ROW)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/wakeup-reports] get', error);
    const missing = error.code === '42P01' || error.message?.includes('does not exist');
    return { row: null, tableMissing: missing };
  }

  if (!data) return { row: null, tableMissing: false };
  return { row: parseRow(data as Record<string, unknown>), tableMissing: false };
}