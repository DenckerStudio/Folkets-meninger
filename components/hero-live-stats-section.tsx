import { unstable_noStore as noStore } from 'next/cache';
import { fetchLandingOpenPollsSnapshot } from '@/lib/landing/home-data';
import { HeroLiveStats } from '@/components/hero-live-stats';

/** Levende avstemningstall — egen Suspense-gren så hero-tekst kan streames først. */
export async function HeroLiveStatsSection() {
  const pollsSnapshot = await fetchLandingOpenPollsSnapshot();
  if (pollsSnapshot === null) {
    noStore();
    return null;
  }
  return <HeroLiveStats snapshot={pollsSnapshot} />;
}