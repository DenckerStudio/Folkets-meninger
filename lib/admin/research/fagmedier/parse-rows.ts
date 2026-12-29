import {
  FAGMEDIER_KILDE_TYPES,
  type FagmedierKildetype,
} from '@/lib/admin/research/fagmedier/config';
import type { FagmedierArticleRow } from '@/lib/admin/research/fagmedier/service';

function cell(row: Record<string, unknown>, key: string): string {
  const direct = row[key];
  if (typeof direct === 'string') return direct.trim();
  const wrapped = row[key.toLowerCase()];
  if (wrapped && typeof wrapped === 'object' && wrapped !== null && 'value' in wrapped) {
    const value = (wrapped as { value?: unknown }).value;
    return typeof value === 'string' ? value.trim() : String(value ?? '').trim();
  }
  return '';
}

export function parseFagmedierRow(raw: unknown): FagmedierArticleRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const url = cell(row, 'url');
  const tittel = cell(row, 'tittel');
  if (!url || !tittel) return null;
  const kildetypeRaw = cell(row, 'kildetype') as FagmedierKildetype;
  const kildetype = (FAGMEDIER_KILDE_TYPES as readonly string[]).includes(kildetypeRaw)
    ? kildetypeRaw
    : 'fagmedium';
  return {
    url,
    tittel,
    ingress: cell(row, 'ingress').slice(0, 500),
    publisert: cell(row, 'publisert') || null,
    kilde: cell(row, 'kilde'),
    omrade: cell(row, 'omrade'),
    kildetype,
  };
}

export function parseFagmedierRows(rawRows: unknown[]): FagmedierArticleRow[] {
  const out: FagmedierArticleRow[] = [];
  for (const raw of rawRows) {
    const parsed = parseFagmedierRow(raw);
    if (parsed) out.push(parsed);
  }
  return out;
}