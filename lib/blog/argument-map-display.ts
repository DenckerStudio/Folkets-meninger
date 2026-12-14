import type { BlogArgumentMapRow } from '@/lib/blog/argument-map';

export type BlogArgumentDeltaVisual =
  | { kind: 'new' }
  | { kind: 'up'; value: number }
  | { kind: 'down'; value: number }
  | { kind: 'none' };

export function blogArgumentDeltaVisual(row: BlogArgumentMapRow): BlogArgumentDeltaVisual {
  if (row.count > 0 && row.delta === row.count) {
    return { kind: 'new' };
  }
  if (row.delta > 0) {
    return { kind: 'up', value: row.delta };
  }
  if (row.delta < 0) {
    return { kind: 'down', value: Math.abs(row.delta) };
  }
  return { kind: 'none' };
}

export function blogArgumentBarPercent(count: number, maxCount: number): number {
  if (maxCount <= 0 || count <= 0) return 0;
  return Math.max(8, Math.round((count / maxCount) * 100));
}