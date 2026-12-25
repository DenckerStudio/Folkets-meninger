import Link from 'next/link';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';

export const metadata = buildPageMetadata({
  title: 'Påmelding bekreftet',
  description: 'Du er påmeldt nyhetsbrevet fra Folkets Meninger.',
  canonicalPath: routes.newsletterConfirmed,
  robots: { index: false, follow: false },
});

export default function NyhetsbrevBekreftetPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-foreground">Takk — du er påmeldt</h1>
      <p className="mt-4 text-base leading-relaxed text-muted-foreground">
        Vi sender bare nyhetsbrev når det er noe nyttig å dele. Du kan når som helst melde deg av via
        lenken i hver utsendelse.
      </p>
      <Link
        href={routes.home}
        className="mt-8 inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-6 py-3 text-base font-semibold text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        Til forsiden
      </Link>
    </div>
  );
}