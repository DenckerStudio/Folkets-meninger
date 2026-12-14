import { z } from 'zod';

export const BLOG_ARGUMENT_MAP_MAX_PER_SIDE = 8;

const isoDateString = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'week_start må være YYYY-MM-DD');

const blogArgumentRowSchema = z
  .object({
    argument: z.string().trim().min(1, 'argument kan ikke være tom'),
    count: z.number().int().min(0),
    delta: z.number().int(),
  })
  .strict();

const blogArgumentSourceCountsSchema = z
  .object({
    horingssvar: z.number().int().min(0),
    stortinget: z.number().int().min(0),
    rss: z.number().int().min(0),
    kommentarer: z.number().int().min(0),
  })
  .strict();

export const blogArgumentMapSnapshotSchema = z
  .object({
    theme: z.string().trim().min(1, 'theme er påkrevd'),
    week_start: isoDateString,
    arguments_for: z.array(blogArgumentRowSchema).max(BLOG_ARGUMENT_MAP_MAX_PER_SIDE),
    arguments_against: z.array(blogArgumentRowSchema).max(BLOG_ARGUMENT_MAP_MAX_PER_SIDE),
    source_counts: blogArgumentSourceCountsSchema,
    generated_at: z.string().datetime(),
  })
  .strict();

export type BlogArgumentMapRow = z.infer<typeof blogArgumentRowSchema>;
export type BlogArgumentMapSourceCounts = z.infer<typeof blogArgumentSourceCountsSchema>;
export type BlogArgumentMapSnapshot = z.infer<typeof blogArgumentMapSnapshotSchema>;

export function parseBlogArgumentMapInput(
  value: unknown,
): { ok: true; snapshot: BlogArgumentMapSnapshot } | { ok: false; error: string } {
  const parsed = blogArgumentMapSnapshotSchema.safeParse(value);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Ugyldig argumentMap';
    return { ok: false, error: message };
  }
  return { ok: true, snapshot: parsed.data };
}

/** Sort by count descending, cap at max per side (after validation). */
export function sortBlogArgumentMapRows(rows: readonly BlogArgumentMapRow[]): BlogArgumentMapRow[] {
  return rows
    .slice()
    .sort((a, b) => b.count - a.count || a.argument.localeCompare(b.argument, 'nb'))
    .slice(0, BLOG_ARGUMENT_MAP_MAX_PER_SIDE);
}

export function normalizeBlogArgumentMapSnapshot(
  snapshot: BlogArgumentMapSnapshot,
): BlogArgumentMapSnapshot {
  return {
    ...snapshot,
    theme: snapshot.theme.trim(),
    arguments_for: sortBlogArgumentMapRows(snapshot.arguments_for),
    arguments_against: sortBlogArgumentMapRows(snapshot.arguments_against),
  };
}

export function blogArgumentMapWeekLabel(weekStart: string): string {
  const [year, month, day] = weekStart.split('-').map((part) => Number(part));
  if (!year || !month || !day) return weekStart;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime())) return weekStart;
  const formatted = new Intl.DateTimeFormat('nb-NO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  return `uke fra ${formatted}`;
}