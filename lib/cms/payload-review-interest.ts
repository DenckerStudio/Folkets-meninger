import 'server-only';

import { getCmsAgentKey, getCmsBaseUrl } from '@/lib/cms/payload-client';

export type PersistReviewInterestResult =
  | { ok: true; updatedAt: string | null }
  | { ok: false; status: number; message: string };

export async function payloadPersistReviewInterest(args: {
  postId: string;
  interestScore: number;
  interestRationale: string;
  interestAiUsed: boolean;
  ifUnmodifiedSince?: string | null;
}): Promise<PersistReviewInterestResult> {
  const base = getCmsBaseUrl();
  const key = getCmsAgentKey();
  if (!base || !key) {
    return { ok: false, status: 503, message: 'CMS er ikke konfigurert' };
  }

  const url = `${base}/api/blog-ops/review-interest`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `users API-Key ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: args.postId,
        interestScore: args.interestScore,
        interestRationale: args.interestRationale,
        interestAiUsed: args.interestAiUsed,
        ifUnmodifiedSince: args.ifUnmodifiedSince ?? null,
      }),
      cache: 'no-store',
    });

    if (res.status === 409) {
      return {
        ok: false,
        status: 409,
        message: 'Utkastet ble endret samtidig — score ikke lagret.',
      };
    }

    if (!res.ok) {
      let message = `CMS returnerte HTTP ${res.status}`;
      try {
        const json = (await res.json()) as { error?: string };
        if (typeof json.error === 'string' && json.error.trim()) message = json.error.trim();
      } catch {
        // ignore
      }
      return { ok: false, status: 502, message };
    }

    const json = (await res.json()) as { ok?: boolean; interestScore?: number; updatedAt?: string | null };
    if (!json.ok || typeof json.interestScore !== 'number') {
      return { ok: false, status: 502, message: 'CMS returnerte ugyldig svar etter lagring.' };
    }
    if (Math.round(json.interestScore) !== Math.round(args.interestScore)) {
      return { ok: false, status: 502, message: 'Lagret interessscore stemmer ikke.' };
    }

    return {
      ok: true,
      updatedAt: json.updatedAt ?? null,
    };
  } catch {
    return { ok: false, status: 502, message: 'Kunne ikke nå CMS' };
  }
}