import { buildGovernmentStatsSnapshot } from '@/lib/government-stats/snapshot';
import {
  meetsInnsiktListingThreshold,
  MIN_PUBLIC_INNSIKT_ISSUES_FOR_PUBLIC_LISTING,
} from '@/lib/public-pages/listing-thresholds';

/** True when åpen innsikt has at least one sak that passes the public aggregate threshold. */
export async function hasPublicInnsiktListingContent(): Promise<boolean> {
  const snapshot = await buildGovernmentStatsSnapshot({ limit: 80 });
  return meetsInnsiktListingThreshold(snapshot.issues.length);
}

export { MIN_PUBLIC_INNSIKT_ISSUES_FOR_PUBLIC_LISTING };