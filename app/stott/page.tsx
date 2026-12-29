import { notFound } from 'next/navigation';
import { StottDonationClient } from '@/components/donations/stott-donation-client';
import { StottPageLayout } from '@/components/stott/stott-page-layout';
import { isPublicDonationsEnabled } from '@/lib/product/flags';
import {
  isSupportPoolE2eFixtureEnabled,
  SUPPORT_POOL_E2E_FIXTURE_POOL,
} from '@/lib/stemme-plus/support-pool-e2e-fixture';
import { isStottPublicPageAvailable } from '@/lib/stemme-plus/stott-public-page-gate';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export const metadata = buildPageMetadata({
  title: 'Støtt Folkets Meninger',
  description:
    'Frivillig støtte til driften av nettstedet. Gir ikke abonnement, ekstra stemme eller betalte funksjoner.',
  canonicalPath: routes.stott,
});

function resolveDonateReturn(
  raw: string | string[] | undefined,
): 'success' | 'cancel' | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === 'success' || value === 'cancel') return value;
  return null;
}

export default async function StottPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isStottPublicPageAvailable(isPublicDonationsEnabled())) {
    notFound();
  }

  const params = await searchParams;
  const donateReturn = resolveDonateReturn(params.donate);
  const previewPool = isSupportPoolE2eFixtureEnabled() ? SUPPORT_POOL_E2E_FIXTURE_POOL : undefined;

  return (
    <StottPageLayout>
      <StottDonationClient donateReturn={donateReturn} previewPool={previewPool} />
    </StottPageLayout>
  );
}