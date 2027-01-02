import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import {
  WeeklyOverviewLoadError,
  WeeklyOverviewSections,
} from '@/components/weekly-overview/weekly-overview-sections';
import { buildWeeklyOverview } from '@/lib/weekly-overview';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { touchTargetLinkClass } from '@/lib/touch-target';

export const revalidate = 3600;

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

export const metadata = buildPageMetadata({
  title: 'Dette skjer nå',
  description:
    'Ukentlig offentlig oversikt: saker nær votering, åpne høringsfrister, oppdaterte sammendrag og antall nye skriftlige spørsmål fra Stortinget.',
  canonicalPath: '/denne-uka',
});

export default async function DenneUkaPage() {
  let loadFailed = false;
  let overview: Awaited<ReturnType<typeof buildWeeklyOverview>> | null = null;

  try {
    overview = await buildWeeklyOverview({ requireVerifiedSources: true });
  } catch (error) {
    console.error('denne-uka: buildWeeklyOverview failed', error);
    loadFailed = true;
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-6 pb-14">
      <header className="space-y-2">
        <Link
          href={routes.home}
          className={cn(
            touchTargetLinkClass,
            focusRing,
            '-ml-1 inline-flex items-center gap-1 rounded-md px-1 text-sm font-medium text-brand hover:underline',
          )}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Forside
        </Link>
        <p className="text-sm font-medium text-muted-foreground">Ukeoversikt</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Dette skjer nå
        </h1>
        {overview ? (
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Følg med på saker, kommende høringsfrister og det som nylig er oppdatert. {overview.window.label}
          </p>
        ) : (
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Offentlig ukeoversikt fra Stortinget og appens sakssammendrag.
          </p>
        )}
      </header>

      {loadFailed || !overview ? <WeeklyOverviewLoadError /> : <WeeklyOverviewSections overview={overview} />}
    </div>
  );
}