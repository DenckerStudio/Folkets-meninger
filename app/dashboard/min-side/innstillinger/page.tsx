import { redirect } from 'next/navigation';
import { MinSideInnstillingerPage } from '@/components/min-side/min-side-section-pages';
import { isAdmin } from '@/lib/admin/gate';
import {
  MIN_SIDE_SETTINGS_DEL_PARAM,
  minSideSettingsHref,
  resolveMinSideSettingsSection,
} from '@/lib/min-side/settings';
import { isPublicDonationsEnabled, isStemmePlusProductPaused } from '@/lib/product/flags';
import { isStripeCheckoutConfigured } from '@/lib/stripe/config';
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
  if (isStemmePlusProductPaused() && del === 'stemme-plus') {
    let target = minSideSettingsHref('personvern');
    if (typeof params.checkout === 'string' && params.checkout.length > 0) {
      target = `${target}&checkout=${encodeURIComponent(params.checkout)}`;
    }
    redirect(target);
  }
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
      publicDonationsEnabled={isPublicDonationsEnabled()}
    />
  );
}