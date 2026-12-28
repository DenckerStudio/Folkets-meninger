import { notFound } from 'next/navigation';
import { StottDonationClient } from '@/components/donations/stott-donation-client';
import { TrustDocLayout } from '@/components/trust/trust-doc-layout';
import { isPublicDonationsEnabled } from '@/lib/product/flags';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';

export const metadata = buildPageMetadata({
  title: 'Støtt Folkets Meninger',
  description:
    'Valgfri engangsdonasjon for å støtte drift og videre utvikling. Gir ikke abonnement eller ekstra stemme.',
  canonicalPath: routes.stott,
});

export default function StottPage() {
  if (!isPublicDonationsEnabled()) {
    notFound();
  }

  return (
    <TrustDocLayout
      eyebrow="Støtte"
      title="Støtt Folkets Meninger"
      description="Engangsdonasjon via Stripe. Pengene går til drift — det opprettes ikke abonnement eller ekstra stemme."
    >
      <StottDonationClient />
    </TrustDocLayout>
  );
}
