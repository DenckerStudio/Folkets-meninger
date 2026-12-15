import Link from 'next/link';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export default function IngenTilgangPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-6 px-4 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">Ingen tilgang</h1>
      <p className="text-base leading-relaxed text-muted-foreground">
        Denne siden er kun for administratorer. Logg inn med en konto som har admin-rolle, eller
        kontakt drift om du trenger tilgang.
      </p>
      <Link
        href={routes.login}
        className="inline-flex min-h-11 w-fit items-center justify-center rounded-md bg-primary px-4 text-base font-medium text-primary-foreground hover:opacity-90"
      >
        Gå til innlogging
      </Link>
    </main>
  );
}