import 'server-only';

import { unstable_cache } from 'next/cache';
import type { PartikartetFilters } from '@/lib/partikartet/filters';
import { filtersCacheKey } from '@/lib/partikartet/filters';
import { computePartikartet } from '@/lib/partikartet/service';
import type { PartikartetPayload } from '@/lib/partikartet/types';

export async function getCachedPartikartet(
  filters: PartikartetFilters,
  pairPartyA: string | null,
  pairPartyB: string | null,
): Promise<PartikartetPayload> {
  const filterKey = filtersCacheKey(filters);
  const pairKey =
    pairPartyA && pairPartyB ? `${pairPartyA}<${pairPartyB}` : 'no-pair';

  const run = unstable_cache(
    async () => computePartikartet(filters, pairPartyA, pairPartyB),
    ['partikartet-v2', filterKey, pairKey],
    { revalidate: 3600 },
  );

  return run();
}