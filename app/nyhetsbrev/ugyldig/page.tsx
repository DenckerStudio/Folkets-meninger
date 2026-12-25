import Link from 'next/link';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';

export const metadata = buildPageMetadata({
  title: 'Lenken fungerer ikke',
  description: 'Bekreftelses- eller avmeldingslenken for nyhetsbrev er ugyldig eller utløpt.',
  canonicalPath: routes.newsletterInvalid,
  robots: { index: false, follow: false },
});

export default function NyhetsbrevUgyldigPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-foreground">Lenken fungerer ikke</h1>
      <p className="mt-4 text-base leading-relaxed text-muted-foreground">
        Bekreftelseslenken kan være utløpt (gyldig i 48 timer), eller lenken er allerede brukt. Be om
        ny påmelding, så sender vi en ny e-post.
      </p>
      <Link
        href={routes.newsletter}
        className="mt-8 inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-6 py-3 text-base font-semibold text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        Gå til påmelding
      </Link>
    </div>
  );
}