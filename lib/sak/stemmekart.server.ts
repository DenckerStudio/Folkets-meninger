import type { SakVotering } from '@/lib/alignment/types';
import type { SakVedtakContext } from '@/lib/alignment/sak-vedtak';
import type { SakTreatmentStatus } from '@/lib/sak-status';
import { fetchVoteringsresultatRows } from '@/lib/sammenlign/votering-results';
import { buildStemmekartOptions, type StemmekartBundle } from '@/lib/sak/stemmekart';
import { buildStemmekartBundleFromParts } from '@/lib/sak/stemmekart-build';
import { pickPrimaryVotering } from '@/lib/stortinget-voteringer';

const MAX_CONCURRENCY = 4;

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];
  const out: R[] = new Array(items.length);
  let index = 0;

  async function worker(): Promise<void> {
    while (index < items.length) {
      const current = index;
      index += 1;
      out[current] = await fn(items[current]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

export async function loadStemmekartBundle(args: {
  voteringer: SakVotering[];
  sakVedtak: SakVedtakContext;
  treatmentStatus: SakTreatmentStatus;
}): Promise<StemmekartBundle> {
  const primary = pickPrimaryVotering(args.voteringer);
  const options = buildStemmekartOptions(args.voteringer, primary);
  const ids = options.map((o) => o.voteringId);

  const rowLists = await mapWithConcurrency(ids, MAX_CONCURRENCY, (voteringId) =>
    fetchVoteringsresultatRows(voteringId),
  );

  const rowsByVoteringId: Record<string, Awaited<ReturnType<typeof fetchVoteringsresultatRows>>> =
    {};
  for (let i = 0; i < ids.length; i += 1) {
    rowsByVoteringId[ids[i]] = rowLists[i] ?? [];
  }

  return buildStemmekartBundleFromParts({
    voteringer: args.voteringer,
    rowsByVoteringId,
    sakVedtak: args.sakVedtak,
    treatmentStatus: args.treatmentStatus,
  });
}