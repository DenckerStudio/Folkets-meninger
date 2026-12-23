import { routes } from '@/lib/routes';
import { meiliHitToPublicHit } from '@/lib/meilisearch/map-documents';
import type { TverrsokN8nIndexUid } from '@/lib/meilisearch/index-uids';
import { meiliDocumentId, type MeiliCrossSearchKind, type TverrsokPublicHit } from '@/lib/meilisearch/types';
import { NRK_DEBATTEN_SOURCE_LABEL } from '@/lib/meilisearch/map-politician-media';

function pickString(obj: Record<string, unknown>, key: string): string {
  const v = obj[key];
  return typeof v === 'string' ? v.trim() : '';
}

function mapStortingetIssueHit(doc: Record<string, unknown>): TverrsokPublicHit | null {
  const sourceId = pickString(doc, 'source_id') || pickString(doc, 'id');
  if (!sourceId) return null;
  const title = pickString(doc, 'short_title') || pickString(doc, 'title') || `Sak ${sourceId}`;
  const excerpt = pickString(doc, 'summary') || pickString(doc, 'title');
  return {
    id: meiliDocumentId('sak', sourceId),
    kind: 'sak',
    title,
    excerpt,
    href: routes.sak(sourceId),
    sourceLabel: 'Stortinget',
  };
}

function mapStortingetHearingHit(doc: Record<string, unknown>): TverrsokPublicHit | null {
  const sourceId = pickString(doc, 'source_id') || pickString(doc, 'id');
  if (!sourceId) return null;
  const title = pickString(doc, 'tittel') || `Høring ${sourceId}`;
  const excerpt =
    pickString(doc, 'tema') || pickString(doc, 'komite_navn') || pickString(doc, 'horing_status');
  return {
    id: meiliDocumentId('horing', sourceId),
    kind: 'horing',
    title,
    excerpt,
    href: routes.horing(sourceId),
    sourceLabel: 'Stortinget',
  };
}

function mapMediaAppearanceHit(doc: Record<string, unknown>): TverrsokPublicHit | null {
  const sourceId = pickString(doc, 'source_id') || pickString(doc, 'id');
  if (!sourceId) return null;
  const politicianId = pickString(doc, 'politician_id');
  const profileUrl = pickString(doc, 'profile_url');
  const href =
    profileUrl && profileUrl.startsWith('/') ? profileUrl : politicianId ? routes.politiker(politicianId) + '?tab=media' : '';
  if (!href) return null;
  const title =
    pickString(doc, 'episode_title') || pickString(doc, 'topic') || pickString(doc, 'politician_name') || 'I media';
  const excerpt = pickString(doc, 'summary_stance') || pickString(doc, 'topic');
  const rawSource = pickString(doc, 'source').toLowerCase();
  const sourceLabel =
    rawSource.includes('nrk') || rawSource.includes('debatten')
      ? NRK_DEBATTEN_SOURCE_LABEL
      : pickString(doc, 'source') || NRK_DEBATTEN_SOURCE_LABEL;
  return {
    id: meiliDocumentId('politiker_media', sourceId),
    kind: 'politiker_media',
    title,
    excerpt,
    href,
    sourceLabel,
  };
}

function mapBlogPostHit(doc: Record<string, unknown>): TverrsokPublicHit | null {
  const slug = pickString(doc, 'slug');
  const sourceId = pickString(doc, 'source_id') || pickString(doc, 'id');
  const url = pickString(doc, 'url');
  let href = '';
  if (url.includes('/blogg/')) {
    try {
      const parsed = new URL(url);
      href = `${parsed.pathname}${parsed.search}`;
    } catch {
      href = '';
    }
  }
  if (!href && slug) {
    href = routes.bloggPost(slug);
  }
  if (!href) return null;
  const title = pickString(doc, 'title') || 'Blogginnlegg';
  const excerpt = pickString(doc, 'excerpt') || pickString(doc, 'body_text').slice(0, 400);
  return {
    id: meiliDocumentId('blogg', slug || sourceId),
    kind: 'blogg',
    title,
    excerpt,
    href,
    sourceLabel: 'Blogg',
  };
}

const INDEX_MAPPERS: Record<
  TverrsokN8nIndexUid,
  (doc: Record<string, unknown>) => TverrsokPublicHit | null
> = {
  stortinget_issues: mapStortingetIssueHit,
  stortinget_hearings: mapStortingetHearingHit,
  media_appearances: mapMediaAppearanceHit,
  blog_posts: mapBlogPostHit,
};

export function meiliN8nIndexHitToPublicHit(
  indexUid: TverrsokN8nIndexUid,
  doc: Record<string, unknown>,
): TverrsokPublicHit | null {
  const unified = meiliHitToPublicHit(doc);
  if (unified) return unified;
  const mapper = INDEX_MAPPERS[indexUid];
  return mapper ? mapper(doc) : null;
}

export const N8N_INDEX_KIND: Record<TverrsokN8nIndexUid, MeiliCrossSearchKind> = {
  stortinget_issues: 'sak',
  stortinget_hearings: 'horing',
  media_appearances: 'politiker_media',
  blog_posts: 'blogg',
};