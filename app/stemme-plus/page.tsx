import { notFound } from 'next/navigation';
import { HeartHandshake } from 'lucide-react';
import { isStemmePlusProductPaused } from '@/lib/product/flags';
import { CivicTick } from '@/components/icons/civic';
import { StemmePlusPublicCta } from '@/components/stemme-plus/stemme-plus-public-cta';
import { StemmePlusPublicPricing } from '@/components/stemme-plus/stemme-plus-public-pricing';
import { SupportPoolSection } from '@/components/stemme-plus/support-pool-section';
import { TrustDocLayout } from '@/components/trust/trust-doc-layout';
import { isStripeCheckoutConfigured } from '@/lib/stripe/config';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';
import {
  formatStemmePlusMonthlyPrice,
  STEMME_PLUS_BENEFITS,
  STEMME_PLUS_NON_INFLUENCE_NOTE,
  STEMME_PLUS_PUBLIC_TAGLINE,
} from '@/lib/stemme-plus/public-page';

export const metadata = buildPageMetadata({
  title: 'Stemme+',
  description: `${STEMME_PLUS_PUBLIC_TAGLINE} ${formatStemmePlusMonthlyPrice()}.`,
  canonicalPath: routes.stemmePlus,
});

export default function StemmePlusPublicPage() {
  if (isStemmePlusProductPaused()) {
    notFound();
  }

  const priceLabel = formatStemmePlusMonthlyPrice();
  const checkoutConfigured = isStripeCheckoutConfigured();

  return (
    <TrustDocLayout
      eyebrow="Støtte"
      title="Stemme+"
      description={`${STEMME_PLUS_PUBLIC_TAGLINE} Stemme, utforsk og høringer forblir gratis.`}
    >
      <section
        className="rounded-2xl border border-brand/25 bg-brand/5 p-5 text-sm leading-relaxed text-foreground"
        aria-labelledby="stemme-plus-fairness-heading"
      >
        <p id="stemme-plus-fairness-heading" className="font-semibold">
          Viktig
        </p>
        <p className="mt-2">{STEMME_PLUS_NON_INFLUENCE_NOTE}</p>
      </section>

      <SupportPoolSection className="my-2" />

      <section>
        <h2 className="text-xl font-bold text-foreground">Velg hvordan du vil støtte</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">Månedlig abonnement</span> gir Stemme+-fordeler.
          <span className="font-medium text-foreground"> Engangsdonasjon</span> er et enkelt beløp uten
          abonnement.
        </p>
        <div className="mt-4">
          <StemmePlusPublicPricing checkoutConfigured={checkoutConfigured} />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-muted/30 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <HeartHandshake className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">{priceLabel}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Du støtter utviklingen av Folkets Meninger. Abonnementet er valgfritt og endrer ikke
              demokratiske funksjoner.
            </p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-foreground">Dette får du</h2>
        <ul className="mt-4 space-y-2.5">
          {STEMME_PLUS_BENEFITS.map((benefit) => (
            <li key={benefit} className="flex items-start gap-2 text-sm text-foreground">
              <CivicTick className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              {benefit}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">Chat med Stemme+</h2>
        <p>
          På sakssider kan du åpne «Spør Stemme+» når du er innlogget med aktivt medlemskap. Chatten
          bruker din egen språkmodellnøkkel, sakdata fra plattformen og kildesøk — slik rettskriv og
          kilder fungerer i dag.
        </p>
      </section>

      <StemmePlusPublicCta className="pt-2" />
    </TrustDocLayout>
  );
}