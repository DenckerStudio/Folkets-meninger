import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarClock, FileText, Info, Vote } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { formatDate } from '@/lib/format/date';
import type { WeeklyOverview, WeeklyOverviewSourceAvailability } from '@/lib/weekly-overview';
import { weeklyPeriodLabelMidSentence } from '@/lib/weekly-overview-labels';
import { routes } from '@/lib/routes';

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';
const linkClass = `inline-flex min-h-11 items-center gap-1 rounded-md text-sm font-medium text-brand hover:underline underline-offset-4 ${focusRing}`;

type OverviewItem = { href: string; title: string; key: string; meta: string | null };
type SectionDefinition = {
  key: keyof WeeklyOverviewSourceAvailability;
  id: string;
  title: string;
  description: string;
  href: string;
  linkLabel: string;
  items: OverviewItem[];
};

function OverviewList({ items }: { items: OverviewItem[] }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li key={item.key}>
          <Link href={item.href} className={`group flex min-h-11 items-center justify-between gap-3 rounded-md py-3 text-left motion-safe:transition-colors hover:bg-muted/60 ${focusRing}`}>
            <div className="min-w-0">
              <span className="font-medium leading-snug text-foreground">{item.title}</span>
              {item.meta ? <span className="mt-1 block text-xs font-medium text-muted-foreground">{item.meta}</span> : null}
            </div>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground group-hover:text-brand" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function OverviewCard({ section }: { section: SectionDefinition }) {
  return (
    <section aria-labelledby={section.id} className="min-w-0">
      <SurfaceCard className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id={section.id} className="text-base font-semibold">{section.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{section.description}</p>
          </div>
          <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-xs tabular-nums text-muted-foreground">{section.items.length} vist</span>
        </div>
        <div className="mt-3"><OverviewList items={section.items} /></div>
        <Link href={section.href} className={linkClass}>{section.linkLabel} <ArrowRight className="size-4" aria-hidden /></Link>
      </SurfaceCard>
    </section>
  );
}

function PeriodGroup({ title, id, label, icon, children }: { title: string; id: string; label: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-3">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-brand">{icon}</span>
        <div>
          <h2 id={id} className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export function WeeklyOverviewLoadError() {
  return (
    <SurfaceCard className="p-5">
      <div role="alert">
        <h2 className="text-base font-semibold">Kunne ikke laste ukeoversikten</h2>
        <p className="mt-2 text-sm text-muted-foreground">Prøv igjen senere, eller utforsk saker i mellomtiden.</p>
      </div>
      <Link href={routes.saker} className={`mt-3 ${linkClass}`}>Gå til Saker <ArrowRight className="size-4" aria-hidden /></Link>
    </SurfaceCard>
  );
}

export function WeeklyOverviewSections({ overview }: { overview: WeeklyOverview }) {
  const { sourceAvailability, window } = overview;
  const futureLabel = weeklyPeriodLabelMidSentence(window.futureRangeLabel);
  const pastLabel = weeklyPeriodLabelMidSentence(window.pastRangeLabel);
  const upcoming: SectionDefinition[] = [
    {
      key: 'openHearings', id: 'horingsfrister', title: 'Åpne høringer med frist snart',
      description: `Innspillsfrist: ${futureLabel} (Europe/Oslo).`,
      href: routes.horinger, linkLabel: 'Se alle høringer',
      items: overview.openHearings.map(item => ({ key: item.hearingId, title: item.title, href: item.href, meta: item.fristLabel })),
    },
    {
      key: 'votingSoon', id: 'votering-snart', title: 'Saker nær votering',
      description: `Åpne saker med planlagt votering: ${futureLabel}.`,
      href: routes.saker, linkLabel: 'Se saker',
      items: overview.votingSoon.map(item => ({ key: item.issueId, title: item.title, href: item.href, meta: item.daysLeftLabel })),
    },
  ];
  const recent: SectionDefinition[] = [
    {
      key: 'votedRecently', id: 'votering-nettopp', title: 'Nylig votert',
      description: `Ferdig behandlet etter voteringsdato i saksgangen: ${pastLabel}.`,
      href: routes.saker, linkLabel: 'Se saker',
      items: overview.votedRecently.map(item => ({ key: item.issueId, title: item.title, href: item.href, meta: item.votedAtLabel ?? null })),
    },
    {
      key: 'newSummaries', id: 'sammendrag', title: 'Oppdaterte sammendrag',
      description: `Oppdatert sakssammendrag: ${pastLabel}.`,
      href: routes.saker, linkLabel: 'Se saker',
      items: overview.newSummaries.map(item => {
        const date = new Date(item.updatedAt);
        return { key: item.issueId, title: item.title, href: item.href,
          meta: Number.isNaN(date.getTime()) ? null : `Oppdatert ${formatDate(date, { day: 'numeric', month: 'long' })}` };
      }),
    },
  ];
  const all = [...upcoming, ...recent];
  const hasContent = (s: SectionDefinition) => sourceAvailability[s.key] && s.items.length > 0;
  const upcomingContent = upcoming.filter(hasContent);
  const recentContent = recent.filter(hasContent);
  const questionsAvailable = sourceAvailability.skriftligeSporsmal;
  const questionSession = overview.skriftligeSporsmal.sessionId;
  const questionCoverageLabel = questionSession ? `Skriftlige spørsmål (sesjon ${questionSession})` : 'Skriftlige spørsmål';
  const showQuestions = questionsAvailable && overview.skriftligeSporsmal.count > 0;
  const unavailable = [...all.filter(s => !sourceAvailability[s.key]).map(s => s.title), ...(!questionsAvailable ? [questionCoverageLabel] : [])];
  const empty = [...all.filter(s => sourceAvailability[s.key] && s.items.length === 0).map(s => s.title), ...(questionsAvailable && !showQuestions ? [questionCoverageLabel] : [])];
  const hasUpcoming = upcomingContent.length > 0;
  const hasRecent = recentContent.length > 0 || showQuestions;

  return (
    <div className="space-y-5">
      <SurfaceCard className="space-y-2 p-4">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0">
            <p className="text-sm font-medium">Om datagrunnlaget</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Oversikten viser et begrenset utvalg i det tilgjengelige datagrunnlaget fra Stortinget og appens sakssammendrag. Antall viste oppføringer er ikke en fullstendig opptelling. Kilder kan være mellomlagret.</p>
            <p className="mt-1 text-xs text-muted-foreground">Ingen persondata eller brukerstemmer.</p>
            <a className={linkClass} href="https://data.stortinget.no/">Stortingets åpne data <ArrowRight className="size-4" aria-hidden /></a>
          </div>
        </div>
        {unavailable.length > 0 ? <p role="status" className="text-sm text-muted-foreground"><strong className="font-medium text-foreground">Ikke tilgjengelig:</strong> {unavailable.join(', ')}.</p> : null}
        {empty.length > 0 ? <p className="text-sm text-muted-foreground"><strong className="font-medium text-foreground">Ingen oppføringer funnet i utvalget:</strong> {empty.join(', ')}.</p> : null}
      </SurfaceCard>
      {!hasUpcoming && !hasRecent ? (
        <SurfaceCard className="p-4">
          <h2 className="font-semibold">Ingen oppføringer å vise akkurat nå</h2>
          <p className="mt-1 text-sm text-muted-foreground">Se datagrunnlaget over. Du kan fortsatt utforske saker og høringer.</p>
          <div className="mt-2 flex flex-wrap gap-4"><Link href={routes.saker} className={linkClass}>Saker <ArrowRight className="size-4" aria-hidden /></Link><Link href={routes.horinger} className={linkClass}>Høringer <ArrowRight className="size-4" aria-hidden /></Link></div>
        </SurfaceCard>
      ) : (
        <div className={`grid items-start gap-6 ${hasUpcoming && hasRecent ? 'lg:grid-cols-2' : ''}`}>
          {hasUpcoming ? <PeriodGroup id="weekly-upcoming" title="Kommer" label={window.futureRangeLabel} icon={<CalendarClock className="size-5" aria-hidden />}>
            {upcomingContent.map(section => <OverviewCard key={section.key} section={section} />)}
          </PeriodGroup> : null}
          {hasRecent ? <PeriodGroup id="weekly-recent" title="Nylig" label={window.pastRangeLabel} icon={<Vote className="size-5" aria-hidden />}>
            {recentContent.map(section => <OverviewCard key={section.key} section={section} />)}
            {showQuestions ? <section aria-labelledby="skriftlige-sporsmal"><SurfaceCard className="p-4 sm:p-5">
              <div className="flex items-start gap-3"><FileText className="mt-1 size-5 shrink-0 text-brand" aria-hidden /><div><h3 id="skriftlige-sporsmal" className="text-base font-semibold">Skriftlige spørsmål</h3><p className="text-xs text-muted-foreground">Registrert i hentet sesjonsliste{questionSession ? ` (${questionSession})` : ''}, {pastLabel}. Uten spørsmålstekst.</p></div></div>
              <p className="mt-3 text-2xl font-semibold tabular-nums">{overview.skriftligeSporsmal.count}</p>
              <p className="text-sm text-muted-foreground">{overview.skriftligeSporsmal.label}</p>
              <Link href={overview.skriftligeSporsmal.href} className={linkClass}>Se spørsmålsoversikten <ArrowRight className="size-4" aria-hidden /></Link>
            </SurfaceCard></section> : null}
          </PeriodGroup> : null}
        </div>
      )}
    </div>
  );
}
