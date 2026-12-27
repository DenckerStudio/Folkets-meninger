import 'server-only';

import {
  getHindsightMemoryByIdWithConfig,
  loadHindsightOverviewWithConfig,
  recallHindsightMemoriesWithConfig,
  retainHindsightMemoryWithConfig,
  type HindsightFetchFn,
  type HindsightOverviewResult,
  type HindsightRecallResult,
  type HindsightRetainInput,
  type HindsightRetainResult,
} from '@/lib/admin/hindsight/hindsight-admin-shared';
import {
  getHindsightServerConfig,
  toHindsightRuntimeConfig,
} from '@/lib/admin/hindsight/server-config';

export type {
  HindsightFetchFn,
  HindsightOverviewResult,
  HindsightRecallResult,
  HindsightRetainInput,
  HindsightRetainResult,
} from '@/lib/admin/hindsight/hindsight-admin-shared';

export {
  HINDSIGHT_OVERVIEW_TIMEOUT_MS,
  HINDSIGHT_RETAIN_TIMEOUT_MS,
} from '@/lib/admin/hindsight/hindsight-admin-shared';

function runtimeFromEnv() {
  return toHindsightRuntimeConfig(getHindsightServerConfig());
}

export async function loadHindsightOverview(options?: {
  fetchImpl?: HindsightFetchFn;
}): Promise<HindsightOverviewResult> {
  return loadHindsightOverviewWithConfig(runtimeFromEnv(), options);
}

export async function recallHindsightMemories(
  query: string,
  bankId?: string,
  options?: { fetchImpl?: HindsightFetchFn },
): Promise<HindsightRecallResult> {
  return recallHindsightMemoriesWithConfig(runtimeFromEnv(), query, bankId, options);
}

export async function getHindsightMemoryById(
  memoryId: string,
  bankId?: string,
  options?: { fetchImpl?: HindsightFetchFn },
) {
  return getHindsightMemoryByIdWithConfig(runtimeFromEnv(), memoryId, bankId, options);
}

export async function retainHindsightMemory(
  input: HindsightRetainInput,
  options?: { fetchImpl?: HindsightFetchFn },
): Promise<HindsightRetainResult> {
  return retainHindsightMemoryWithConfig(runtimeFromEnv(), input, options);
}