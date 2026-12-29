import { notFound } from 'next/navigation';
import { StottDonationClient } from '@/components/donations/stott-donation-client';
import { TrustDocLayout } from '@/components/trust/trust-doc-layout';
import { isPublicDonationsEnabled } from '@/lib/product/flags';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export const metadata = buildPageMetadata({
  title: 'Støtt Folkets Meninger',
  description:
    'Valgfri engangsdonasjon for å støtte drift og videre utvikling. Gir ikke abonnement eller ekstra stemme.',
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
  if (!isPublicDonationsEnabled()) {
    notFound();
  }

  const params = await searchParams;
  const donateReturn = resolveDonateReturn(params.donate);

  return (
    <TrustDocLayout
      eyebrow="Støtte"
      title="Støtt Folkets Meninger"
      description="Engangsdonasjon via Stripe. Pengene går til drift — det opprettes ikke abonnement eller ekstra stemme."
    >
      <StottDonationClient donateReturn={donateReturn} />
    </TrustDocLayout>
  );
}
