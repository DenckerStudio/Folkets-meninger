import {
  ADMIN_RECOMMENDATION_KINDS,
  type AdminRecommendationItem,
  type AdminRecommendationKind,
  type AdminRecommendationLink,
  type AdminRecommendationMetrics,
  type AdminRecommendationRef,
  type AdminRecommendationsSnapshot,
} from '@/lib/admin/analytics/recommendations.types';

export const ADMIN_RECOMMENDATION_KIND_LABELS: Record<AdminRecommendationKind, string> = {
  blog_topic: 'Bloggtemaer',
  issue: 'Saker',
  politician: 'Politikere',
  trend: 'Trender',
};

export const ADMIN_RECOMMENDATION_KIND_ORDER: AdminRecommendationKind[] = [
  'blog_topic',
  'issue',
  'politician',
  'trend',
];

function isKind(value: string): value is AdminRecommendationKind {
  return (ADMIN_RECOMMENDATION_KINDS as readonly string[]).includes(value);
}

function readMetricNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return null;
}

function mapMetrics(raw: unknown): AdminRecommendationMetrics | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  return {
    pageviews: readMetricNumber(row.pageviews),
    visitors: readMetricNumber(row.visitors),
    changePct: readMetricNumber(row.change_pct),
    previousPageviews: readMetricNumber(row.previous_pageviews),
    pageviews30d: readMetricNumber(row.pageviews_30d),
    visitors30d: readMetricNumber(row.visitors_30d),
  };
}

function mapLink(raw: unknown): AdminRecommendationLink | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const label = typeof row.label === 'string' ? row.label.trim() : '';
  const path = typeof row.path === 'string' ? row.path.trim() : '';
  if (!label || !path) return null;
  return { label, path };
}

const ADMIN_RECOMMENDATION_REF_TYPES = ['issue', 'politician', 'blog_post'] as const;

function mapRef(raw: unknown): AdminRecommendationRef | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const typeRaw = row.type;
  const type =
    typeRaw === null
      ? null
      : typeof typeRaw === 'string' &&
          (ADMIN_RECOMMENDATION_REF_TYPES as readonly string[]).includes(typeRaw.trim())
        ? (typeRaw.trim() as AdminRecommendationRef['type'])
        : null;
  const idRaw = row.id;
  const id =
    idRaw === null || idRaw === undefined
      ? null
      : typeof idRaw === 'string'
        ? idRaw.trim() || null
        : null;
  if (type === null && id === null) return null;
  return { type, id };
}

function mapItem(raw: unknown): AdminRecommendationItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const kindRaw = typeof row.kind === 'string' ? row.kind.trim() : '';
  if (!isKind(kindRaw)) return null;
  const title = typeof row.title === 'string' ? row.title.trim() : '';
  const reason = typeof row.reason === 'string' ? row.reason.trim() : '';
  const priority = row.priority;
  if (!title || !reason) return null;
  if (priority !== 1 && priority !== 2 && priority !== 3) return null;

  const linksRaw = row.links;
  const links: AdminRecommendationLink[] = [];
  if (Array.isArray(linksRaw)) {
    for (const link of linksRaw) {
      const mapped = mapLink(link);
      if (mapped) links.push(mapped);
    }
  }

  return {
    kind: kindRaw,
    title,
    reason,
    priority,
    metrics: mapMetrics(row.metrics),
    links,
    ref: mapRef(row.ref),
  };
}

export function parseAdminRecommendationsRpcPayload(
  data: unknown,
): AdminRecommendationsSnapshot | null {
  if (data === null || data === undefined) return null;
  if (typeof data !== 'object' || Array.isArray(data)) return null;
  const row = data as Record<string, unknown>;
  const id = typeof row.id === 'string' ? row.id : String(row.id ?? '');
  const runDate = typeof row.run_date === 'string' ? row.run_date : '';
  const generatedAt = typeof row.generated_at === 'string' ? row.generated_at : '';
  const storedAt = typeof row.stored_at === 'string' ? row.stored_at : '';
  const model = typeof row.model === 'string' ? row.model : '';
  const periodDays = typeof row.period_days === 'number' ? row.period_days : Number(row.period_days);
  if (!id || !runDate || !generatedAt || !model || !Number.isFinite(periodDays)) return null;

  const sourceSummary =
    row.source_summary === null || row.source_summary === undefined
      ? null
      : typeof row.source_summary === 'string'
        ? row.source_summary
        : null;

  const items: AdminRecommendationItem[] = [];
  if (Array.isArray(row.items)) {
    for (const item of row.items) {
      const mapped = mapItem(item);
      if (mapped) items.push(mapped);
    }
  }

  return {
    id,
    runDate,
    generatedAt,
    storedAt,
    periodDays,
    model,
    sourceSummary,
    items,
  };
}

export function groupRecommendationsByKind(
  items: AdminRecommendationItem[],
): Array<{ kind: AdminRecommendationKind; label: string; items: AdminRecommendationItem[] }> {
  const byKind = new Map<AdminRecommendationKind, AdminRecommendationItem[]>();
  for (const kind of ADMIN_RECOMMENDATION_KIND_ORDER) {
    byKind.set(kind, []);
  }
  for (const item of items) {
    const bucket = byKind.get(item.kind);
    if (bucket) bucket.push(item);
  }

  return ADMIN_RECOMMENDATION_KIND_ORDER.map((kind) => ({
    kind,
    label: ADMIN_RECOMMENDATION_KIND_LABELS[kind],
    items: [...(byKind.get(kind) ?? [])].sort((a, b) => a.priority - b.priority),
  })).filter((group) => group.items.length > 0);
}

/** Avrundet heltall for visning i anbefalingskort (matcher stats-linje). */
export function formatSignedPercent(value: number): string {
  const rounded = Math.round(value);
  const formatted = Math.abs(rounded).toLocaleString('nb-NO');
  if (rounded > 0) return `(+${formatted} %)`;
  if (rounded < 0) return `(-${formatted} %)`;
  return '(0 %)';
}

export function formatRecommendationMetricsLine(
  metrics: AdminRecommendationMetrics | null,
  periodDays: number,
): string | null {
  if (!metrics) return null;

  const parts: string[] = [];

  if (metrics.pageviews !== null) {
    let line = `${metrics.pageviews.toLocaleString('nb-NO')} visninger siste ${periodDays} d`;
    if (metrics.changePct !== null) {
      line = `${line} ${formatSignedPercent(metrics.changePct)}`;
    }
    parts.push(line);
  } else if (metrics.visitors !== null) {
    let line = `${metrics.visitors.toLocaleString('nb-NO')} besøkende siste ${periodDays} d`;
    if (metrics.changePct !== null) {
      line = `${line} ${formatSignedPercent(metrics.changePct)}`;
    }
    parts.push(line);
  }

  if (metrics.pageviews30d !== null) {
    parts.push(`${metrics.pageviews30d.toLocaleString('nb-NO')} visninger siste 30 d`);
  }
  if (metrics.visitors30d !== null) {
    parts.push(`${metrics.visitors30d.toLocaleString('nb-NO')} besøkende siste 30 d`);
  }

  if (parts.length === 0) return null;
  return parts.join(' · ');
}

export function formatRecommendationsGeneratedAtOslo(iso: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('nb-NO', {
    timeZone: 'Europe/Oslo',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}