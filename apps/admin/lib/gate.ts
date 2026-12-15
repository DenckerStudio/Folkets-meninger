import { redirect } from 'next/navigation';
import { isAdmin as baseIsAdmin, requireAdmin as baseRequireAdmin } from '../../../lib/admin/gate';
import { getServerSupabase } from '@/lib/supabase-server';
import { routes } from '@/lib/routes';

export const isAdmin = baseIsAdmin;
export const requireAdmin = baseRequireAdmin;

/** Admin-app: ikke-admin sendes til /ingen-tilgang (ikke offentlig dashboard). */
export async function requireAdminPage(nextPath: string = routes.admin): Promise<void> {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`${routes.login}?next=${encodeURIComponent(nextPath)}`);
  }

  const admin = await isAdmin(user.id, user.email);
  if (!admin) {
    redirect('/ingen-tilgang');
  }
}