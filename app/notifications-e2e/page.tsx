import { notFound } from 'next/navigation';
import { NotificationFixture } from './fixture';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function NotificationE2ePage({ searchParams }: {
  searchParams: Promise<{ surface?: string }>;
}) {
  if (process.env.FM_NOTIFICATION_INBOX_E2E_PAGE !== '1') notFound();
  const { surface } = await searchParams;
  return <NotificationFixture surface={surface === 'page' ? 'page' : 'bell'} />;
}
