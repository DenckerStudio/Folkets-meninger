import { notFound } from 'next/navigation';
import { ProfileLayoutFixture } from './fixture';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function ProfileE2ePage({ searchParams }: { searchParams: Promise<{ path?: string }> }) {
  // No auth bypass: this is a separate synthetic-only route, absent unless CI explicitly enables it.
  if (process.env.FM_PROFILE_LAYOUT_E2E_PAGE !== '1') notFound();
  const { path } = await searchParams;
  const validPath = path && /^\/dashboard\/min-side(?:\/(?:mine-holdninger|hjertesaker|partiene|innstillinger)(?:\?del=(?:preferanser|varsler|stemme-plus|personvern))?)?$/.test(path);
  return <ProfileLayoutFixture path={validPath ? path! : '/dashboard/min-side'} />;
}
