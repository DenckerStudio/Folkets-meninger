import { notFound } from 'next/navigation';
import { SyntheticPollJourney } from './fixture';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function PollJourneyE2e({ searchParams }: { searchParams: Promise<{ scenario?: string }> }) {
  if (process.env.FM_POLL_JOURNEY_E2E_PAGE !== '1') notFound();
  const scenario = (await searchParams).scenario;
  return <SyntheticPollJourney scenario={scenario === 'legacy' || scenario === 'closed' || scenario === 'missing' ? scenario : 'review'} />;
}
