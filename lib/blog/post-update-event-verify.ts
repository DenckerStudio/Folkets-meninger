import { canonicalSourceUrl } from '@/lib/sources/normalize';
import { fetchStortingetHoringById } from '@/lib/stortinget-horinger';
import { fetchSakVoteringer, sakVoteringTimeMs } from '@/lib/stortinget-voteringer';
import { corpusContainsExactToken } from '@/lib/blog/post-update-text-match';
import type { PostUpdateLinkContext } from '@/lib/blog/post-update-event-match';
import type { PostUpdateEventReference } from '@/lib/blog/post-update-event-reference';

export type PostUpdateEventVerifyEvidence = {
  provider: string;
  kind: string;
  matched: Record<string, string>;
  notes: string[];
  eventOccurredAt?: string | null;
};

export type PostUpdateEventVerifyResult =
  | { ok: true; evidence: PostUpdateEventVerifyEvidence }
  | { ok: false; certainty: 'mismatch' | 'uncertain'; reason: string };

function sourceUrlSet(urls: string[]): Set<string> {
  const set = new Set<string>();
  for (const raw of urls) {
    try {
      set.add(canonicalSourceUrl(raw.trim()).toLowerCase());
    } catch {
      /* ignore */
    }
  }
  return set;
}

function isoFromMs(ms: number | null): string | null {
  if (ms == null || !Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

export async function verifyPostUpdateEventReference(args: {
  reference: PostUpdateEventReference;
  post: PostUpdateLinkContext;
  sourceCorpus: string;
  sourceUrls: string[];
}): Promise<PostUpdateEventVerifyResult> {
  const { reference, post, sourceCorpus } = args;
  const corpus = sourceCorpus.trim();
  if (!corpus) {
    return { ok: false, certainty: 'uncertain', reason: 'Mangler kildetekst for hendelsesverifisering.' };
  }

  if (reference.provider === 'stortinget') {
    if (reference.kind === 'votering') {
      const sakId = reference.sak_id?.trim() ?? '';
      const voteringId = reference.votering_id?.trim() ?? '';
      if (!sakId || !voteringId) {
        return {
          ok: false,
          certainty: 'uncertain',
          reason: 'votering krever sak_id og votering_id i event_reference.',
        };
      }
      if (!post.relatedSakIds.includes(sakId)) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: 'Voteringens sak finnes ikke på innlegget.',
        };
      }
      const voteringer = await fetchSakVoteringer(sakId);
      const numericId = Number.parseInt(voteringId, 10);
      const row = voteringer.find((entry) => entry.votering_id === numericId);
      if (!row) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: 'Fant ikke voteringen hos Stortinget for denne saken.',
        };
      }
      return {
        ok: true,
        evidence: {
          provider: 'stortinget',
          kind: 'votering',
          matched: { sak_id: sakId, votering_id: voteringId },
          notes: ['Hentet fra data.stortinget.no/eksport/voteringer'],
          eventOccurredAt: isoFromMs(sakVoteringTimeMs(row)),
        },
      };
    }

    if (reference.kind === 'horing') {
      const horingId = reference.horing_id?.trim() ?? '';
      if (!horingId) {
        return {
          ok: false,
          certainty: 'uncertain',
          reason: 'horing krever horing_id i event_reference.',
        };
      }
      const hearing = await fetchStortingetHoringById(horingId);
      if (!hearing) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: 'Fant ikke høringen hos Stortinget.',
        };
      }
      const sakIdsOnHoring = (hearing.horing_sak_info_liste ?? [])
        .map((row) => (row.sak_id != null ? String(row.sak_id) : ''))
        .filter(Boolean);
      const onPostByHoring = post.relatedHoringIds.includes(horingId);
      const onPostBySak = sakIdsOnHoring.some((id) => post.relatedSakIds.includes(id));
      if (!onPostByHoring && !onPostBySak) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: 'Høringen er ikke knyttet til innleggets sak eller høring.',
        };
      }
      const matchedSak =
        sakIdsOnHoring.find((id) => post.relatedSakIds.includes(id)) ?? post.relatedSakIds[0] ?? '';
      return {
        ok: true,
        evidence: {
          provider: 'stortinget',
          kind: 'horing',
          matched: { horing_id: horingId, sak_id: matchedSak },
          notes: ['Hentet fra data.stortinget.no/eksport/horinger'],
          eventOccurredAt: null,
        },
      };
    }

    const sakId = reference.sak_id?.trim() ?? '';
    if (!sakId || !post.relatedSakIds.includes(sakId)) {
      return {
        ok: false,
        certainty: 'mismatch',
        reason: 'Sak-ID i event_reference matcher ikke innlegget.',
      };
    }
    if (!corpusContainsExactToken(corpus, sakId)) {
      return {
        ok: false,
        certainty: 'mismatch',
        reason: 'Kildeteksten bekrefter ikke sak-ID for hendelsen.',
      };
    }
    return {
      ok: true,
      evidence: {
        provider: 'stortinget',
        kind: 'sak',
        matched: { sak_id: sakId },
        notes: ['Sak-ID bekreftet mot Stortingets hørings-/sakdata'],
        eventOccurredAt: null,
      },
    };
  }

  const urls = sourceUrlSet([...args.sourceUrls, reference.primary_source_url]);
  let primaryCanonical: string;
  try {
    primaryCanonical = canonicalSourceUrl(reference.primary_source_url).toLowerCase();
  } catch {
    return {
      ok: false,
      certainty: 'uncertain',
      reason: 'Ugyldig primary_source_url i event_reference.',
    };
  }
  if (!urls.has(primaryCanonical)) {
    return {
      ok: false,
      certainty: 'mismatch',
      reason: 'primary_source_url finnes ikke i oppdateringens kilder.',
    };
  }

  const allowedOnPost = new Set<string>([
    ...post.relatedSakIds,
    ...post.relatedHoringIds,
    ...(post.sourceEvent ? [post.sourceEvent] : []),
    ...post.postSourceUrls.flatMap((url) => {
      try {
        return [canonicalSourceUrl(url).toLowerCase()];
      } catch {
        return [];
      }
    }),
  ]);

  for (const id of reference.subject_identifiers) {
    if (!corpusContainsExactToken(corpus, id)) {
      return {
        ok: false,
        certainty: 'mismatch',
        reason: `Identifikator «${id}» finnes ikke i kildeteksten.`,
      };
    }
    const tiesToPost =
      post.relatedSakIds.includes(id) ||
      post.relatedHoringIds.includes(id) ||
      (post.sourceEvent != null && post.sourceEvent === id) ||
      allowedOnPost.has(id.toLowerCase());
    if (!tiesToPost) {
      return {
        ok: false,
        certainty: 'mismatch',
        reason: `Identifikator «${id}» kobler ikke til innleggets sak/hendelse.`,
      };
    }
  }

  return {
    ok: true,
    evidence: {
      provider: 'external',
      kind: 'document',
      matched: { primary_source_url: reference.primary_source_url },
      notes: reference.subject_identifiers.map((id) => `Identifikator i korpus: ${id}`),
      eventOccurredAt: null,
    },
  };
}