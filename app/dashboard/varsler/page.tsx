import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getServerSupabase } from '@/lib/supabase-server';
import { loginWithNext } from '@/lib/safe-redirect';
import { NotificationInboxPage } from '@/components/notifications/notification-inbox-page';
import { NOTIFICATION_INBOX_PATH } from '@/components/notifications/inbox-transport';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Varsler | Folkets Meninger', robots: { index: false, follow: false } };

export default async function VarslerPage() {
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginWithNext(NOTIFICATION_INBOX_PATH));
  return <NotificationInboxPage key={user.id} userId={user.id} />;
}
