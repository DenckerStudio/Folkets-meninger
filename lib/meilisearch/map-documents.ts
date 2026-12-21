import { routes } from '@/lib/routes';
import {
  meiliDocumentId,
  type MeiliCrossSearchDocument,
  type MeiliCrossSearchKind,
} from '@/lib/meilisearch/types';

function unixOrNull(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

export function mapStortingetIssueToMeiliDocument(row: {
  id: string;
  title: string | null;
  korttittel?: string | null;
}): MeiliCrossSearchDocument {
  const id = String(row.id).trim();
  const title = (row.korttittel ?? row.title ?? `Sak ${id}`).trim();
  return {
    id: meiliDocumentId('sak', id),
    kind: 'sak',
    title,
    excerpt: (row.title ?? '').trim(),
    href: routes.sak(id),
    sourceLabel: 'Stortinget',
    politicianId: null,
    politicianName: null,
    topic: null,
    airDate: null,
    publishedAt: null,
  };
}

export function mapStortingetHoringToMeiliDocument(row: {
  id: string;
  title?: string | null;
  undertittel?: string | null;
}): MeiliCrossSearchDocument {
  const id = String(row.id).trim();
  const title = (row.title ?? `Høring ${id}`).trim();
  const excerpt = (row.undertittel ?? '').trim();
  return {
    id: meiliDocumentId('horing', id),
    kind: 'horing',
    title,
    excerpt,
    href: routes.horing(id),
    sourceLabel: 'Stortinget',
    politicianId: null,
    politicianName: null,
    topic: null,
    airDate: null,
    publishedAt: null,
  };
}

export function mapSporsmalToMeiliDocument(row: {
  id: string | number;
  title: string;
  question_text?: string | null;
  datert_dato?: string | null;
  sporsmal_fra_navn?: string | null;
}): MeiliCrossSearchDocument {
  const id = String(row.id);
  const title = row.title.trim();
  const excerpt = (row.question_text ?? '').trim().slice(0, 400);
  const publishedAt = unixOrNull(row.datert_dato ?? null);
  return {
    id: meiliDocumentId('sporsmal', id),
    kind: 'sporsmal',
    title,
    excerpt,
    href: routes.sporsmalDetail(id),
    sourceLabel: 'Stortinget',
    politicianId: null,
    politicianName: row.sporsmal_fra_navn?.trim() || null,
    topic: null,
    airDate: publishedAt,
    publishedAt,
  };
}

export function mapBlogPostToMeiliDocument(row: {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt?: string | null;
}): MeiliCrossSearchDocument {
  const slug = row.slug.trim();
  const publishedAt = unixOrNull(row.publishedAt ?? null);
  return {
    id: meiliDocumentId('blogg', slug),
    kind: 'blogg',
    title: row.title.trim(),
    excerpt: row.excerpt.trim(),
    href: routes.bloggPost(slug),
    sourceLabel: 'Blogg',
    politicianId: null,
    politicianName: null,
    topic: null,
    airDate: publishedAt,
    publishedAt,
  };
}

export function meiliHitToPublicHit(doc: Record<string, unknown>): {
  id: string;
  kind: MeiliCrossSearchKind;
  title: string;
  excerpt: string;
  href: string;
  sourceLabel: string;
} | null {
  const id = typeof doc.id === 'string' ? doc.id : '';
  const kind = doc.kind;
  const title = typeof doc.title === 'string' ? doc.title : '';
  const excerpt = typeof doc.excerpt === 'string' ? doc.excerpt : '';
  const href = typeof doc.href === 'string' ? doc.href : '';
  const sourceLabel = typeof doc.sourceLabel === 'string' ? doc.sourceLabel : 'Folkets Meninger';
  if (!id || !title || !href) return null;
  if (typeof kind !== 'string') return null;
  return {
    id,
    kind: kind as MeiliCrossSearchKind,
    title,
    excerpt,
    href,
    sourceLabel,
  };
}