import Link from 'next/link';
import { TrustDocLayout } from '@/components/trust/trust-doc-layout';
import { LandingFaqAccordion } from '@/components/ui/landing-faq-accordion';
import { OM_FAQ } from '@/lib/landing/om-content';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';

export const metadata = buildPageMetadata({
  title: 'Vanlige spørsmål',
  description:
    'Svar på vanlige spørsmål om Folkets Meninger: representativitet, uavhengighet, finansiering og hvem som står bak.',
  canonicalPath: routes.faq,
});

export default function FaqPage() {
  return (
    <TrustDocLayout
      eyebrow="FAQ"
      title="Spørsmål vi ofte får"
      description="Korte svar om hvordan Folkets Meninger fungerer, hvem som står bak og hvordan tjenesten finansieres."
      relatedNavAriaLabel="FAQ – relaterte sider"
    >
      <LandingFaqAccordion items={OM_FAQ} />
      <p className="text-sm leading-relaxed text-muted-foreground">
        Fant du ikke svar?{' '}
        <Link className="font-medium text-brand underline" href={routes.omOss}>
          Les mer om oss
        </Link>{' '}
        eller{' '}
        <Link className="font-medium text-brand underline" href={routes.innspill}>
          send innspill
        </Link>
        .
      </p>
    </TrustDocLayout>
  );
}