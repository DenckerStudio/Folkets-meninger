import Link from 'next/link';
import { CalendarDays } from 'lucide-react';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { EmptyState } from '@/components/dashboard/empty-state';
import { PageHeader } from '@/components/page-header';
import HoringerKalender from '@/components/kalender/horinger-kalender';
import { dedupeWrittenDeadlineEventsForDisplay } from '@/lib/kalender-display';
import { hearingsToKalenderEvents, toKalenderEventDto } from '@/lib/kalender-events';
import { resolveKalenderSiteOrigin, STORTINGET_HORINGER_ICS_URL } from '@/lib/kalender-ics';
import { routes } from '@/lib/routes';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { fetchStortingetHoringer } from '@/lib/stortinget-horinger';

export const revalidate = 600;

export const metadata = buildPageMetadata({
  title: 'Kalender',
  description: 'Høringer og innspillsfrister fra Stortinget i kalendervisning. Abonner eller bla.',
  canonicalPath: '/dashboard/kalender',
});

export default async function KalenderPage() {
  let loadFailed = false;
  let events: ReturnType<typeof toKalenderEventDto>[] = [];
  try {
    const hearings = await fetchStortingetHoringer();
    events = dedupeWrittenDeadlineEventsForDisplay(hearingsToKalenderEvents(hearings).map(toKalenderEventDto), hearings);
  } catch (error) {
    loadFailed = true;
    console.error('Error fetching calendar hearings:', error);
  }

  const origin = resolveKalenderSiteOrigin();
  const icsHttpsUrl = `${origin}${routes.horingerIcs}`;
  const webcalUrl = icsHttpsUrl.replace(/^https:/, 'webcal:').replace(/^http:/, 'webcal:');

  return (
    <DashboardPage className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Kalender" description="Se kommende innspillsfrister og høringstidspunkter fra Stortinget." />
        <Link href={routes.horinger} className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:self-auto">
          <CalendarDays className="h-4 w-4 shrink-0" aria-hidden /> Høringslisten
        </Link>
      </div>

      {events.length === 0 ? (
        <EmptyState
          title={loadFailed ? 'Klarte ikke å hente høringer' : 'Ingen høringsdatoer tilgjengelig'}
          description={loadFailed ? 'Stortingets åpne data svarer ikke akkurat nå. Prøv igjen om litt.' : 'Det er ingen datoer å vise i den tilgjengelige høringslisten.'}
          tone={loadFailed ? 'error' : 'empty'}
        />
      ) : (
        <HoringerKalender
          events={events}
          nowIso={new Date().toISOString()}
          icsHttpsUrl={icsHttpsUrl}
          webcalUrl={webcalUrl}
          stortingetIcsUrl={STORTINGET_HORINGER_ICS_URL}
        />
      )}

      <p className="text-sm text-muted-foreground">
        Kilde:{' '}
        <a
          href="https://data.stortinget.no/"
          className="inline-flex min-h-11 items-center underline hover:text-foreground"
          target="_blank"
          rel="noopener noreferrer"
        >
          Stortinget åpne data
        </a>
        .
      </p>
    </DashboardPage>
  );
}
