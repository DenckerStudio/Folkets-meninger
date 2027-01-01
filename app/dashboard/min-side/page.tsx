import { redirect } from 'next/navigation';
import { MinSideOverviewPanel } from '@/components/min-side/min-side-overview-panel';
import { isAdmin } from '@/lib/admin/gate';
import { listUserBadges } from '@/lib/knowledge/service';
import { loadUserProfileImpact } from '@/lib/profile/load-user-impact';
import { legacyMinSideRedirectFromSearchParams } from '@/lib/min-side/sections';
import { getUserPointsProfile } from '@/lib/user-points-profile';
import { getServerSupabase } from '@/lib/supabase-server';
import { readUserSubscription } from '@/lib/stemme-plus/service';
import { isStemmePlusActive } from '@/lib/stemme-plus/tier';
import type { UserPointsProgress } from '@/lib/user-points-levels';
import type { EarnedBadge } from '@/lib/knowledge/types';
import type { UserProfileImpact } from '@/lib/profile/user-impact-model';

export default async function MinSideOverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const legacyRedirect = legacyMinSideRedirectFromSearchParams(params);
  if (legacyRedirect) {
    redirect(legacyRedirect);
  }

  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const viewerIsAdmin = await isAdmin(user.id, user.email);

  let impact: UserProfileImpact | null = null;
  let impactError = false;
  let points: number | null = null;
  let pointsProgress: UserPointsProgress | null = null;
  let badges: EarnedBadge[] | null = null;
  let isStemmePlus = false;

  try {
    impact = await loadUserProfileImpact(user.id);
  } catch {
    impactError = true;
  }

  // Independent read failures must not look like zero points or no earned badges.
  const [pointsResult, badgeResult, subscriptionResult] = await Promise.allSettled([
    getUserPointsProfile(user.id),
    listUserBadges(user.id),
    readUserSubscription(supabase, user.id),
  ]);
  if (pointsResult.status === 'fulfilled') {
    points = pointsResult.value.points;
    pointsProgress = pointsResult.value.progress;
  }
  if (badgeResult.status === 'fulfilled') badges = badgeResult.value;
  if (subscriptionResult.status === 'fulfilled') {
    isStemmePlus = isStemmePlusActive(subscriptionResult.value);
  }

  return (
    <MinSideOverviewPanel
      user={user}
      impact={impact}
      impactError={impactError}
      points={points}
      pointsProgress={pointsProgress}
      badges={badges}
      isStemmePlus={isStemmePlus}
      showAdminLink={viewerIsAdmin}
    />
  );
}