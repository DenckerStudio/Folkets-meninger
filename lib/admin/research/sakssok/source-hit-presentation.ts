import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

/** Dekoder HTML-entiteter i titler og ingress som kommer fra Lovdata m.m. */
export function presentSourceHit(hit: SakssokSourceHit): SakssokSourceHit {
  return {
    ...hit,
    title: decodeHtmlEntities(hit.title),
    snippet: hit.snippet ? decodeHtmlEntities(hit.snippet) : hit.snippet,
    outlet: hit.outlet ? decodeHtmlEntities(hit.outlet) : hit.outlet,
    bodyText: hit.bodyText ? decodeHtmlEntities(hit.bodyText) : hit.bodyText,
  };
}