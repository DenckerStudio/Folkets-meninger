import { postgrestErrorCode } from '@/lib/admin/postgrest-error';
import type {
  AdminResearchArgumentMap,
  AdminResearchArgumentMapsView,
  ArgumentMapArgumentRow,
  ArgumentMapSourceCounts,
  ArgumentMapSourceLink,
  ArgumentMapWeeklySummary,
} from '@/lib/admin/research/argument-maps/types';
import {
  ARGUMENT_SOURCE_TYPES,
  resolveInnleggCount,
  type ArgumentSourceType,
} from '@/lib/research/argument-maps/innlegg-count';
import { isoWeekFromWeekStart } from '@/lib/research/argument-maps/iso-week';
import { getServiceSupabase } from '@/lib/supabase';

const EMPTY_SOURCE_COUNTS: ArgumentMapSourceCounts = {
  horingssvar: 0,
  stortinget: 0,
  rss: 0,
  kommentarer: 0,
};

const SOURCE_TYPE_SET = new Set<string>(ARGUMENT_SOURCE_TYPES);

function isMissingTable(error: unknown): boolean {
  const code = postgrestErrorCode(error);
  return code === '42P01' || code === 'PGRST205';
}

function asInt(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    if (Number.isFinite(n)) return Math.trunc(n);
  }
  return 0;
}

function mapSourceLinks(raw: unknown): ArgumentMapSourceLink[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      const title = typeof r.title === 'string' ? r.title.trim() : '';
      const url = typeof r.url === 'string' ? r.url.trim() : '';
      const sourceTypeRaw = typeof r.source_type === 'string' ? r.source_type.trim() : '';
      if (!title || !url || !SOURCE_TYPE_SET.has(sourceTypeRaw)) return null;
      return {
        title,
        url,
        sourceType: sourceTypeRaw as ArgumentSourceType,
      };
    })
    .filter((row): row is ArgumentMapSourceLink => row !== null);
}

function mapArguments(rows: unknown): ArgumentMapArgumentRow[] {
  if (!Array.isArray(rows)) return [];
  const mapped = rows
    .map((row) => {
      if (!row || typeof row !== 'object') return null;
      const r = row as Record<string, unknown>;
      const argument = typeof r.argument === 'string' ? r.argument.trim() : '';
      if (!argument) return null;
      const sources = mapSourceLinks(r.sources);
      const source_types = Array.isArray(r.source_types)
        ? r.source_types
            .filter((item): item is string => typeof item === 'string')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
      const innleggCount = resolveInnleggCount({
        count: asInt(r.count),
        innlegg_count: r.innlegg_count === undefined ? undefined : asInt(r.innlegg_count),
        sources: sources.map((source) => ({
          title: source.title,
          url: source.url,
          source_type: source.sourceType,
        })),
      });
      return {
        argument,
        innleggCount,
        delta: asInt(r.delta),
        sources,
        ...(source_types && source_types.length > 0 ? { sourceTypes: source_types } : {}),
      };
    })
    .filter((row): row is ArgumentMapArgumentRow => row !== null);
  mapped.sort(
    (a, b) => b.innleggCount - a.innleggCount || a.argument.localeCompare(b.argument, 'nb'),
  );
  return mapped;
}

function mapSourceCounts(value: unknown): ArgumentMapSourceCounts {
  if (!value || typeof value !== 'object') return { ...EMPTY_SOURCE_COUNTS };
  const r = value as Record<string, unknown>;
  return {
    horingssvar: asInt(r.horingssvar),
    stortinget: asInt(r.stortinget),
    rss: asInt(r.rss),
    kommentarer: asInt(r.kommentarer),
  };
}

function mapRow(row: Record<string, unknown>): AdminResearchArgumentMap {
  return {
    id: String(row.id),
    theme: String(row.theme),
    issueId:
      row.issue_id === null || row.issue_id === undefined
        ? null
        : String(row.issue_id).trim() || null,
    weekStart: String(row.week_start),
    argumentsFor: mapArguments(row.arguments_for),
    argumentsAgainst: mapArguments(row.arguments_against),
    suggestedIssues: Array.isArray(row.suggested_issues)
      ? row.suggested_issues
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const r = item as Record<string, unknown>;
            const issueId = typeof r.issue_id === 'string' ? r.issue_id.trim() : '';
            const reason = typeof r.reason === 'string' ? r.reason.trim() : '';
            if (!issueId || !reason) return null;
            return { issueId, reason };
          })
          .filter((item): item is { issueId: string; reason: string } => item !== null)
      : [],
    suggestedQuestions: Array.isArray(row.suggested_questions)
      ? row.suggested_questions
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const r = item as Record<string, unknown>;
            const question = typeof r.question === 'string' ? r.question.trim() : '';
            const reason = typeof r.reason === 'string' ? r.reason.trim() : '';
            if (!question || !reason) return null;
            return { question, reason };
          })
          .filter((item): item is { question: string; reason: string } => item !== null)
      : [],
    sourceCounts: mapSourceCounts(row.source_counts),
    model: typeof row.model === 'string' && row.model.trim() ? row.model.trim() : null,
    runId: typeof row.run_id === 'string' && row.run_id.trim() ? row.run_id.trim() : null,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
  };
}

function mapWeeklySummary(row: Record<string, unknown>): ArgumentMapWeeklySummary {
  return {
    isoWeek: String(row.iso_week),
    summary: String(row.summary),
    generatedAt: String(row.generated_at),
    published: row.published === true,
  };
}

export const adminArgumentMapsNotReady: AdminResearchArgumentMapsView = {
  ready: false,
  tableMissing: true,
  themes: [],
  weekOptions: [],
  selectedTheme: null,
  selectedWeekStart: null,
  map: null,
  weeklySummary: null,
  weeklySummaryTableMissing: true,
};

async function listThemes(): Promise<string[]> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('research_argument_maps')
    .select('theme')
    .order('theme', { ascending: true });

  if (error) throw error;
  const unique = new Set<string>();
  for (const row of data ?? []) {
    const theme = typeof row.theme === 'string' ? row.theme.trim() : '';
    if (theme) unique.add(theme);
  }
  return [...unique];
}

async function listWeeksForTheme(theme: string): Promise<string[]> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('research_argument_maps')
    .select('week_start')
    .eq('theme', theme)
    .order('week_start', { ascending: false });

  if (error) throw error;
  return (data ?? [])
    .map((row) => (typeof row.week_start === 'string' ? row.week_start : null))
    .filter((value): value is string => Boolean(value));
}

async function fetchMap(theme: string, weekStart: string): Promise<AdminResearchArgumentMap | null> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('research_argument_maps')
    .select('*')
    .eq('theme', theme)
    .eq('week_start', weekStart)
    .maybeSingle();

  if (error) throw error;
  if (!data || typeof data !== 'object') return null;
  return mapRow(data as Record<string, unknown>);
}

async function fetchWeeklySummaryForIssue(
  issueId: string,
  isoWeek: string,
): Promise<{ summary: ArgumentMapWeeklySummary | null; tableMissing: boolean }> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('research_issue_weekly_summaries')
    .select('iso_week, summary, generated_at, published')
    .eq('issue_id', issueId)
    .eq('iso_week', isoWeek)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error)) {
      return { summary: null, tableMissing: true };
    }
    throw error;
  }
  if (!data || typeof data !== 'object') {
    return { summary: null, tableMissing: false };
  }
  return {
    summary: mapWeeklySummary(data as Record<string, unknown>),
    tableMissing: false,
  };
}

export async function loadAdminResearchArgumentMapsView(options: {
  theme?: string | null;
  weekStart?: string | null;
}): Promise<AdminResearchArgumentMapsView> {
  try {
    const themes = await listThemes();
    if (themes.length === 0) {
      return {
        ready: true,
        tableMissing: false,
        themes: [],
        weekOptions: [],
        selectedTheme: null,
        selectedWeekStart: null,
        map: null,
        weeklySummary: null,
        weeklySummaryTableMissing: false,
      };
    }

    const selectedTheme =
      options.theme && themes.includes(options.theme) ? options.theme : themes[0]!;

    const weekOptions = await listWeeksForTheme(selectedTheme);
    const selectedWeekStart =
      options.weekStart && weekOptions.includes(options.weekStart)
        ? options.weekStart
        : weekOptions[0] ?? null;

    const map =
      selectedWeekStart != null
        ? await fetchMap(selectedTheme, selectedWeekStart)
        : null;

    let weeklySummary: ArgumentMapWeeklySummary | null = null;
    let weeklySummaryTableMissing = false;
    if (map?.issueId && selectedWeekStart) {
      const isoWeek = isoWeekFromWeekStart(selectedWeekStart);
      if (isoWeek) {
        const fetched = await fetchWeeklySummaryForIssue(map.issueId, isoWeek);
        weeklySummary = fetched.summary;
        weeklySummaryTableMissing = fetched.tableMissing;
      }
    }

    return {
      ready: true,
      tableMissing: false,
      themes,
      weekOptions,
      selectedTheme,
      selectedWeekStart,
      map,
      weeklySummary,
      weeklySummaryTableMissing,
    };
  } catch (error) {
    if (isMissingTable(error)) {
      return adminArgumentMapsNotReady;
    }
    throw error;
  }
}