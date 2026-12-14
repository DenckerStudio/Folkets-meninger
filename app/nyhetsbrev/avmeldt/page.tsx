import Link from 'next/link';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';

export const metadata = buildPageMetadata({
  title: 'Avmeldt fra nyhetsbrev',
  description: 'Du er avmeldt nyhetsbrevet fra Folkets Meninger.',
  canonicalPath: routes.newsletterUnsubscribed,
  robots: { index: false, follow: false },
});

export default function NyhetsbrevAvmeldtPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-[#001433]">Du er avmeldt</h1>
      <p className="mt-4 text-base leading-relaxed text-[#001433]/65">
        Vi sender ikke flere nyhetsbrev til denne adressen. Du kan melde deg på igjen når som helst.
      </p>
      <Link
        href={routes.newsletter}
        className="mt-8 inline-flex min-h-11 items-center justify-center rounded-full border border-[#00205b]/15 px-6 py-3 text-base font-semibold text-[#00205b]"
      >
        Meld meg på igjen
      </Link>
    </div>
  );
}