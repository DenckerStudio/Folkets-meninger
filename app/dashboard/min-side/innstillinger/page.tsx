import { MinSideInnstillingerPage } from '@/components/min-side/min-side-section-pages';
import { isAdmin } from '@/lib/admin/gate';
import { isStripeCheckoutConfigured } from '@/lib/stripe/config';
import {
  MIN_SIDE_SETTINGS_DEL_PARAM,
  resolveMinSideSettingsSection,
} from '@/lib/min-side/settings';
import { getServerSupabase } from '@/lib/supabase-server';

export default async function MinSideInnstillingerRoute({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const del = typeof params[MIN_SIDE_SETTINGS_DEL_PARAM] === 'string'
    ? params[MIN_SIDE_SETTINGS_DEL_PARAM]
    : null;
  const initialSection = resolveMinSideSettingsSection(del);

  const checkoutConfigured = isStripeCheckoutConfigured();
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const viewerIsAdmin = user ? await isAdmin(user.id, user.email) : false;

  return (
    <MinSideInnstillingerPage
      checkoutConfigured={checkoutConfigured}
      isAdmin={viewerIsAdmin}
      userId={user?.id ?? ''}
      initialSection={initialSection}
    />
  );
}