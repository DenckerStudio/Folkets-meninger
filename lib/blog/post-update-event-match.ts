import { canonicalSourceUrl } from '@/lib/sources/normalize';

export const POST_UPDATE_EVENT_KINDS = [
  'stortinget_sak',
  'stortinget_horing',
  'source_event',
  'external',
] as const;

export type PostUpdateEventKind = (typeof POST_UPDATE_EVENT_KINDS)[number];

export const POST_UPDATE_EXTERNAL_STRONG_LINKS = [
  'shared_sak_id',
  'shared_horing_id',
  'shared_source_event',
  'shared_post_primary_source_url',
  'regjeringen_document_in_post_sources',
] as const;

export type PostUpdateExternalStrongLink = (typeof POST_UPDATE_EXTERNAL_STRONG_LINKS)[number];

export type PostUpdateEventBinding = {
  kind: PostUpdateEventKind;
  sakId?: string | null;
  horingId?: string | null;
  sourceEvent?: string | null;
  external?: {
    strongLink: PostUpdateExternalStrongLink;
    primarySourceUrl: string;
    documentIdsInCorpus?: string[];
    anchoredSakId?: string | null;
    anchoredHoringId?: string | null;
  } | null;
};

export type PostUpdateLinkContext = {
  slug: string;
  sourceEvent: string | null;
  relatedSakIds: string[];
  relatedHoringIds: string[];
  postSourceUrls: string[];
};

export type PostUpdateMatchEvidence = {
  kind: PostUpdateEventKind;
  certainty: 'certain';
  postSlug: string;
  matchedSakIds: string[];
  matchedHoringIds: string[];
  matchedSourceEvent: string | null;
  strongLink?: PostUpdateExternalStrongLink;
  primarySourceUrl?: string;
  notes: string[];
};

export type PostUpdateMatchResult =
  | { ok: true; evidence: PostUpdateMatchEvidence }
  | { ok: false; certainty: 'mismatch' | 'uncertain'; reason: string };

function normalizeId(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

function postSourceUrlSet(urls: string[]): Set<string> {
  const set = new Set<string>();
  for (const raw of urls) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    try {
      set.add(canonicalSourceUrl(trimmed).toLowerCase());
    } catch {
      set.add(trimmed.toLowerCase());
    }
  }
  return set;
}

function urlHost(value: string): string | null {
  try {
    return new URL(value.trim()).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function includesId(list: string[], id: string): boolean {
  const needle = id.trim();
  if (!needle) return false;
  return list.some((row) => row.trim() === needle);
}

export function matchPostUpdateEventToPost(
  binding: PostUpdateEventBinding,
  post: PostUpdateLinkContext,
): PostUpdateMatchResult {
  const notes: string[] = [];
  const sakId = normalizeId(binding.sakId);
  const horingId = normalizeId(binding.horingId);
  const sourceEvent = normalizeId(binding.sourceEvent);

  const matchedSakIds: string[] = [];
  const matchedHoringIds: string[] = [];

  if (sakId && includesId(post.relatedSakIds, sakId)) matchedSakIds.push(sakId);
  if (horingId && includesId(post.relatedHoringIds, horingId)) matchedHoringIds.push(horingId);

  if (sakId && horingId && matchedSakIds.length === 0 && matchedHoringIds.length === 0) {
    return {
      ok: false,
      certainty: 'mismatch',
      reason: 'Hverken sak- eller hørings-ID i hendelsen finnes på innlegget.',
    };
  }

  if (sakId && !includesId(post.relatedSakIds, sakId)) {
    return {
      ok: false,
      certainty: 'mismatch',
      reason: `Sak-ID ${sakId} er ikke knyttet til dette innlegget.`,
    };
  }

  if (horingId && !includesId(post.relatedHoringIds, horingId)) {
    return {
      ok: false,
      certainty: 'mismatch',
      reason: `Hørings-ID ${horingId} er ikke knyttet til dette innlegget.`,
    };
  }

  switch (binding.kind) {
    case 'stortinget_sak': {
      if (!sakId) {
        return { ok: false, certainty: 'uncertain', reason: 'Mangler sak-ID for stortinget_sak.' };
      }
      if (!includesId(post.relatedSakIds, sakId)) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: `Sak-ID ${sakId} matcher ikke innleggets saker.`,
        };
      }
      return {
        ok: true,
        evidence: {
          kind: binding.kind,
          certainty: 'certain',
          postSlug: post.slug,
          matchedSakIds: [sakId],
          matchedHoringIds: [],
          matchedSourceEvent: null,
          notes: ['Eksakt stortinget_sak-ID'],
        },
      };
    }
    case 'stortinget_horing': {
      if (!horingId) {
        return {
          ok: false,
          certainty: 'uncertain',
          reason: 'Mangler hørings-ID for stortinget_horing.',
        };
      }
      if (!includesId(post.relatedHoringIds, horingId)) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: `Hørings-ID ${horingId} matcher ikke innleggets høringer.`,
        };
      }
      return {
        ok: true,
        evidence: {
          kind: binding.kind,
          certainty: 'certain',
          postSlug: post.slug,
          matchedSakIds: [],
          matchedHoringIds: [horingId],
          matchedSourceEvent: null,
          notes: ['Eksakt stortinget_horing-ID'],
        },
      };
    }
    case 'source_event': {
      const postEvent = normalizeId(post.sourceEvent);
      if (!sourceEvent || !postEvent) {
        return {
          ok: false,
          certainty: 'uncertain',
          reason: 'Mangler sourceEvent på hendelse eller innlegg.',
        };
      }
      if (sourceEvent !== postEvent) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: 'sourceEvent på hendelsen matcher ikke innleggets sourceEvent.',
        };
      }
      return {
        ok: true,
        evidence: {
          kind: binding.kind,
          certainty: 'certain',
          postSlug: post.slug,
          matchedSakIds: [],
          matchedHoringIds: [],
          matchedSourceEvent: sourceEvent,
          notes: ['Eksakt sourceEvent'],
        },
      };
    }
    case 'external': {
      const external = binding.external;
      if (!external || typeof external !== 'object') {
        return {
          ok: false,
          certainty: 'uncertain',
          reason: 'Eksterne hendelser krever external med strongLink.',
        };
      }

      const primary = external.primarySourceUrl?.trim() ?? '';
      if (!primary) {
        return {
          ok: false,
          certainty: 'uncertain',
          reason: 'Eksterne hendelser krever primarySourceUrl.',
        };
      }

      const host = urlHost(primary);
      if (!host) {
        return {
          ok: false,
          certainty: 'uncertain',
          reason: 'Ugyldig primarySourceUrl.',
        };
      }

      const strong = external.strongLink;
      const postUrls = postSourceUrlSet(post.postSourceUrls);
      let primaryCanonical: string;
      try {
        primaryCanonical = canonicalSourceUrl(primary).toLowerCase();
      } catch {
        return {
          ok: false,
          certainty: 'uncertain',
          reason: 'Kunne ikke normalisere primarySourceUrl.',
        };
      }

      const anchoredSak = normalizeId(external.anchoredSakId) || sakId;
      const anchoredHoring = normalizeId(external.anchoredHoringId) || horingId;

      if (anchoredSak && anchoredHoring) {
        const sakOk = includesId(post.relatedSakIds, anchoredSak);
        const horingOk = includesId(post.relatedHoringIds, anchoredHoring);
        if (sakOk !== horingOk) {
          return {
            ok: false,
            certainty: 'uncertain',
            reason: 'Motstridende sak- og høringsanker — usikker kobling.',
          };
        }
      }

      if (anchoredSak && !includesId(post.relatedSakIds, anchoredSak)) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: `Anker-sak ${anchoredSak} finnes ikke på innlegget.`,
        };
      }

      if (anchoredHoring && !includesId(post.relatedHoringIds, anchoredHoring)) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: `Anker-høring ${anchoredHoring} finnes ikke på innlegget.`,
        };
      }

      switch (strong) {
        case 'shared_sak_id': {
          if (!anchoredSak || !includesId(post.relatedSakIds, anchoredSak)) {
            return {
              ok: false,
              certainty: 'mismatch',
              reason: 'shared_sak_id krever sak-ID som finnes på innlegget.',
            };
          }
          notes.push(`Delt sak-ID ${anchoredSak}`);
          break;
        }
        case 'shared_horing_id': {
          if (!anchoredHoring || !includesId(post.relatedHoringIds, anchoredHoring)) {
            return {
              ok: false,
              certainty: 'mismatch',
              reason: 'shared_horing_id krever hørings-ID som finnes på innlegget.',
            };
          }
          notes.push(`Delt hørings-ID ${anchoredHoring}`);
          break;
        }
        case 'shared_source_event': {
          const postEvent = normalizeId(post.sourceEvent);
          if (!postEvent || sourceEvent !== postEvent) {
            return {
              ok: false,
              certainty: 'mismatch',
              reason: 'shared_source_event krever identisk sourceEvent på innlegg og hendelse.',
            };
          }
          notes.push('Delt sourceEvent');
          break;
        }
        case 'shared_post_primary_source_url': {
          if (!postUrls.has(primaryCanonical)) {
            return {
              ok: false,
              certainty: 'mismatch',
              reason: 'primarySourceUrl finnes ikke blant innleggets kildelenker.',
            };
          }
          notes.push('Delt primærkildelenke med innlegget');
          break;
        }
        case 'regjeringen_document_in_post_sources': {
          if (host !== 'regjeringen.no' && !host.endsWith('.regjeringen.no')) {
            return {
              ok: false,
              certainty: 'uncertain',
              reason: 'regjeringen_document_in_post_sources krever regjeringen.no-kilde.',
            };
          }
          if (!postUrls.has(primaryCanonical)) {
            return {
              ok: false,
              certainty: 'mismatch',
              reason: 'Regjeringskilden finnes ikke blant innleggets kildelenker.',
            };
          }
          const docIds = external.documentIdsInCorpus ?? [];
          if (docIds.length === 0) {
            return {
              ok: false,
              certainty: 'uncertain',
              reason: 'Regjeringskobling krever dokument-ID-er i kildetekst.',
            };
          }
          notes.push(`Regjeringskilde med ${docIds.length} dokument-ID i korpus`);
          break;
        }
        default: {
          const _exhaustive: never = strong;
          return {
            ok: false,
            certainty: 'uncertain',
            reason: `Ukjent strongLink: ${String(_exhaustive)}`,
          };
        }
      }

      if (sakId && !includesId(post.relatedSakIds, sakId)) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: 'Ekstra sak-ID i hendelsen matcher ikke innlegget.',
        };
      }

      return {
        ok: true,
        evidence: {
          kind: binding.kind,
          certainty: 'certain',
          postSlug: post.slug,
          matchedSakIds: anchoredSak ? [anchoredSak] : matchedSakIds,
          matchedHoringIds: anchoredHoring ? [anchoredHoring] : matchedHoringIds,
          matchedSourceEvent: sourceEvent || null,
          strongLink: strong,
          primarySourceUrl: primary,
          notes,
        },
      };
    }
    default: {
      const _never: never = binding.kind;
      return {
        ok: false,
        certainty: 'uncertain',
        reason: `Ukjent event kind: ${String(_never)}`,
      };
    }
  }
}