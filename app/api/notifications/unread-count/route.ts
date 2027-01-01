import { getServerSupabase } from '@/lib/supabase-server';
import { unavailableUnreadCount, unreadCountResponse } from '@/lib/notifications/unread-count';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = await getServerSupabase();
    const response = await unreadCountResponse({
      async currentUserId() {
        const { data: { user }, error } = await supabase.auth.getUser();
        // A genuinely signed-out visitor keeps the existing zero-count response.
        // Other auth failures must not impersonate a verified empty inbox.
        if (!user && error && error.name !== 'AuthSessionMissingError') throw error;
        return user?.id ?? null;
      },
      async countUnread(userId) {
        return supabase
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .is('read_at', null);
      },
    });
    if (!response.ok) console.error('Unread count unavailable');
    return response;
  } catch {
    console.error('Unread count API unavailable');
    return unavailableUnreadCount();
  }
}
