import { unstable_noStore as noStore } from 'next/cache';
import { HeroLiveStats } from '@/components/hero-live-stats';
import { HeroOpenPollCard } from '@/components/hero-open-poll-card';
import { fetchLandingOpenPollsPayload } from '@/lib/landing/home-data';

/** Levende avstemningstall — egen Suspense-gren så hero-tekst kan streames først. */
export async function HeroLiveStatsSection() {
  const payload = await fetchLandingOpenPollsPayload();
  if (payload === null) {
    noStore();
    return null;
  }
  if (payload.heroPoll) {
    return <HeroOpenPollCard snapshot={payload.snapshot} heroPoll={payload.heroPoll} />;
  }
  if (payload.snapshot.openCount <= 0) return null;
  return <HeroLiveStats snapshot={payload.snapshot} />;
}