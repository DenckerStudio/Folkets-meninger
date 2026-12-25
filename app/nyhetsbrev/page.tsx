import { NewsletterForm } from '@/components/newsletter-form';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';

export const metadata = buildPageMetadata({
  title: 'Nyhetsbrev',
  description:
    'Meld deg på nyhetsbrevet fra Folkets Meninger med bare e-post — med bekreftelse før du får utsendelser.',
  canonicalPath: routes.newsletter,
});

export default function NyhetsbrevPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-10 px-4 pb-8 sm:px-6 lg:px-8">
      <div className="space-y-4 pt-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-accent">
          Nyhetsbrev
        </p>
        <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
          Hold deg oppdatert
        </h1>
        <p className="mx-auto max-w-xl text-lg leading-relaxed text-muted-foreground">
          Få sporadiske oppdateringer om saker, funksjoner og det som skjer på Folkets Meninger — uten
          å opprette konto.
        </p>
      </div>

      <NewsletterForm />
    </div>
  );
}