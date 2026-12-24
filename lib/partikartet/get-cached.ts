import 'server-only';

import { unstable_cache } from 'next/cache';
import type { PartikartetFilters } from '@/lib/partikartet/filters';
import { filtersCacheKey } from '@/lib/partikartet/filters';
import {
  computePartikartetBaseEvaluation,
  isPartikartetBaseCacheable,
  partikartetPayloadFromBase,
  type PartikartetBaseEvaluation,
} from '@/lib/partikartet/service';
import type { PartikartetPayload } from '@/lib/partikartet/types';

export class PartikartetCacheSkipError extends Error {
  readonly base: PartikartetBaseEvaluation;

  constructor(base: PartikartetBaseEvaluation) {
    super('partikartet_cache_skip');
    this.name = 'PartikartetCacheSkipError';
    this.base = base;
  }
}

export type CachedPartikartetResult = {
  payload: PartikartetPayload;
  /** When true, route should set Cache-Control: no-store (transient upstream degradation). */
  bypassLongLivedCache: boolean;
};

export async function getCachedPartikartet(
  filters: PartikartetFilters,
  pairPartyA: string | null,
  pairPartyB: string | null,
): Promise<CachedPartikartetResult> {
  let bypassLongLivedCache = false;
  let base: PartikartetBaseEvaluation;

  try {
    const filterKey = filtersCacheKey(filters);
    const run = unstable_cache(
      async () => {
        const evaluated = await computePartikartetBaseEvaluation(filters);
        if (!isPartikartetBaseCacheable(evaluated)) {
          throw new PartikartetCacheSkipError(evaluated);
        }
        return evaluated;
      },
      ['partikartet-base-v4', filterKey],
      { revalidate: 3600 },
    );
    base = await run();
  } catch (error) {
    if (error instanceof PartikartetCacheSkipError) {
      base = error.base;
      bypassLongLivedCache = true;
    } else {
      base = await computePartikartetBaseEvaluation(filters);
      bypassLongLivedCache = !isPartikartetBaseCacheable(base);
    }
  }

  if (!bypassLongLivedCache && !isPartikartetBaseCacheable(base)) {
    bypassLongLivedCache = true;
  }

  const payload = partikartetPayloadFromBase(base, pairPartyA, pairPartyB);
  return { payload, bypassLongLivedCache };
}