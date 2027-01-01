'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarPlus, ChevronDown, ChevronLeft, ChevronRight, Clock, Download, MapPin } from 'lucide-react';
import {
  buildMonthGrid,
  countEventsByDay,
  dayKey,
  eventsForDayKey,
  eventsForMonth,
  osloParts,
  type KalenderEventDto,
  type KalenderEventKind,
} from '@/lib/kalender-events';
import { calendarEventDisplayStatus, preferredCalendarDay, upcomingCalendarEvents, upcomingOpenInnspillDeadlines } from '@/lib/kalender-display';
import { EmptyState } from '@/components/dashboard/empty-state';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { dashboardControlClass } from '@/components/dashboard/filter-field';
import { cn } from '@/lib/utils';
import { formatDate, formatTime } from '@/lib/format/date';
import { getHoringStatusBadgeClass } from '@/lib/stortinget-horinger';

const WEEKDAYS = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'] as const;
const ALL_COMMITTEES = 'Alle komiteer';
const UPCOMING_LIMIT = 5;

type KindFilter = 'all' | KalenderEventKind;
type StatusFilter = 'all' | 'open' | 'planned';
type HoringerKalenderProps = {
  events: KalenderEventDto[];
  icsHttpsUrl: string;
  webcalUrl: string;
  stortingetIcsUrl: string;
  nowIso?: string;
};

function formatDayHeading(key: string): string {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function monthTitle(year: number, month: number): string {
  return formatDate(new Date(Date.UTC(year, month, 1, 12)), { month: 'long', year: 'numeric' });
}

const controlButton = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-40 disabled:hover:bg-card';

function EventRow({ event, includeDate, now }: { event: KalenderEventDto; includeDate: boolean; now: Date }) {
  const label = event.kind === 'session' ? 'Høringstidspunkt' : event.deadlineLabel ?? 'Frist';
  const status = calendarEventDisplayStatus(event,now);
  return (
    <li>
      <Link href={event.href} className="group flex min-h-11 items-start gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-lg">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">{label}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${getHoringStatusBadgeClass(status.kind)}`}>{status.label}</span>
          </div>
          <p className="break-words text-sm font-semibold leading-snug text-foreground group-hover:text-brand">{event.title}</p>
          {event.komite ? <p className="text-xs text-muted-foreground">{event.komite}</p> : null}
          <div className="flex flex-wrap items-start gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-start gap-1.5">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <time dateTime={event.start}>
                {includeDate ? `${formatDate(event.start, { day:'numeric', month:'long', year:'numeric' })} · ` : ''}
                kl. {formatTime(event.start, { hour:'2-digit', minute:'2-digit' })}
              </time>
            </span>
            {event.location ? <span className="inline-flex items-start gap-1"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />{event.location}</span> : null}
          </div>
        </div>
        <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-brand" aria-hidden />
      </Link>
    </li>
  );
}

export default function HoringerKalender({ events, icsHttpsUrl, webcalUrl, stortingetIcsUrl, nowIso }: HoringerKalenderProps) {
  const [now, setNow] = useState(() => nowIso ? new Date(nowIso) : new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const first = window.setTimeout(refresh,0);
    const timer = window.setInterval(refresh,30_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, []);
  const today = osloParts(now);
  const todayKey = dayKey(now);
  const [year, setYear] = useState(today.year);
  const [month, setMonth] = useState(today.month);
  const [selectedKey, setSelectedKey] = useState(todayKey);
  const [agendaMode, setAgendaMode] = useState<'upcoming' | 'day'>('upcoming');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [committeeFilter, setCommitteeFilter] = useState(ALL_COMMITTEES);

  const committees = useMemo(() => [ALL_COMMITTEES, ...Array.from(new Set(events.flatMap(event => event.komite ? [event.komite] : []))).sort((a,b) => a.localeCompare(b,'nb'))], [events]);
  const filtered = useMemo(() => events.filter(event => {
    if (kindFilter !== 'all' && event.kind !== kindFilter) return false;
    if (statusFilter !== 'all' && event.statusKind !== statusFilter) return false;
    if (committeeFilter !== ALL_COMMITTEES && event.komite !== committeeFilter) return false;
    return true;
  }), [events,kindFilter,statusFilter,committeeFilter]);
  const monthEvents = useMemo(() => eventsForMonth(filtered, year, month), [filtered,year,month]);
  // Include adjacent-month cells in the displayed month grid: their event dots
  // must be accurate, even before that date has been selected.
  const counts = useMemo(() => countEventsByDay(filtered), [filtered]);
  const grid = useMemo(() => buildMonthGrid(year,month), [year,month]);
  const selectedEvents = useMemo(() => eventsForDayKey(filtered, selectedKey), [filtered,selectedKey]);
  const upcoming = useMemo(() => upcomingOpenInnspillDeadlines(filtered,now), [filtered,now]);
  const fallbackUpcoming = useMemo(() => upcomingCalendarEvents(filtered,now), [filtered,now]);
  const upcomingAgenda = upcoming.length > 0 ? upcoming : fallbackUpcoming;
  const showUpcoming = agendaMode === 'upcoming' && upcomingAgenda.length > 0;
  const agendaEvents = showUpcoming ? upcomingAgenda.slice(0,UPCOMING_LIMIT) : selectedEvents;
  const filtersActive = kindFilter !== 'all' || statusFilter !== 'all' || committeeFilter !== ALL_COMMITTEES;
  const min = osloParts(new Date(Date.UTC(today.year,today.month - 6,1,12)));
  const max = osloParts(new Date(Date.UTC(today.year,today.month + 12,1,12)));
  const monthIndex = (y:number,m:number) => y*12 + m;
  const minIndex = monthIndex(min.year,min.month);
  const maxIndex = monthIndex(max.year,max.month);
  const currentIndex = monthIndex(year,month);

  function goMonth(delta:number) {
    if (currentIndex + delta < minIndex || currentIndex + delta > maxIndex) return;
    const next = osloParts(new Date(Date.UTC(year,month+delta,1,12)));
    setYear(next.year);
    setMonth(next.month);
    setSelectedKey(preferredCalendarDay(filtered,next.year,next.month,now));
    setAgendaMode('day');
  }

  function resetFilters() {
    setKindFilter('all');
    setStatusFilter('all');
    setCommitteeFilter(ALL_COMMITTEES);
    setAgendaMode('upcoming');
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <SurfaceCard padded={false} className="grid gap-2 p-3 sm:grid-cols-3 sm:p-4">
        <label className="relative">
          <span className="sr-only">Filtrer på type</span>
          <select value={kindFilter} onChange={e => setKindFilter(e.target.value as KindFilter)} className={dashboardControlClass()}>
            <option value="all">Alle typer</option>
            <option value="session">Høringstidspunkter</option>
            <option value="deadline">Frister</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        </label>
        <label className="relative">
          <span className="sr-only">Filtrer på status</span>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as StatusFilter)} className={dashboardControlClass()}>
            <option value="all">Alle statuser</option>
            <option value="open">Aktive</option>
            <option value="planned">Planlagt</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        </label>
        <label className="relative">
          <span className="sr-only">Filtrer på komité</span>
          <select value={committeeFilter} onChange={e => setCommitteeFilter(e.target.value)} className={dashboardControlClass()}>
            {committees.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        </label>
        {filtersActive ? <button type="button" onClick={resetFilters} className={`${controlButton} justify-self-start sm:col-span-3`}>Nullstill filtre</button> : null}
      </SurfaceCard>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(18rem,0.9fr)_minmax(0,1.4fr)]">
        <SurfaceCard padded={false} className="min-w-0 self-start p-4">
          <section aria-labelledby="calendar-agenda-title" className="space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 id="calendar-agenda-title" className="text-base font-semibold capitalize" aria-live="polite">{showUpcoming ? upcoming.length > 0 ? 'Neste innspillsfrister' : 'Kommende hendelser' : formatDayHeading(selectedKey)}</h2>
                {showUpcoming ? <p className="mt-1 text-xs text-muted-foreground">{upcoming.length > 0 ? 'Åpne høringer med innspillsfrist i fremtiden, norsk tid.' : 'Aktive og planlagte hendelser, norsk tid.'}</p> : null}
              </div>
              {upcomingAgenda.length > 0 && !showUpcoming ? <button type="button" onClick={() => setAgendaMode('upcoming')} className={controlButton}>{upcoming.length > 0 ? 'Neste frister' : 'Kommende'}</button> : null}
            </div>
            {agendaEvents.length > 0 ? (
              <>
                <ul className="divide-y divide-border">{agendaEvents.map(event => <EventRow key={event.id} event={event} includeDate={showUpcoming} now={now} />)}</ul>
                {showUpcoming && upcomingAgenda.length > UPCOMING_LIMIT ? <p className="text-xs text-muted-foreground">Viser de {UPCOMING_LIMIT} nærmeste av {upcomingAgenda.length}. Velg en dag i kalenderen for flere.</p> : null}
              </>
            ) : (
              <EmptyState compact title="Ingen hendelser denne dagen" description={filtersActive ? 'Endre filtrene eller velg en annen dato.' : 'Velg en markert dato i kalenderen.'}
                action={filtersActive ? <button type="button" onClick={resetFilters} className={controlButton}>Nullstill filtre</button> : undefined} />
            )}
          </section>
        </SurfaceCard>
        <SurfaceCard padded={false} className="min-w-0 p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold capitalize" aria-live="polite">{monthTitle(year,month)}</h2>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => goMonth(-1)} disabled={currentIndex <= minIndex} className={`${controlButton} w-11 px-0`} aria-label="Forrige måned"><ChevronLeft className="h-4 w-4" aria-hidden /></button>
              <button type="button" onClick={() => {setYear(today.year);setMonth(today.month);setSelectedKey(todayKey);setAgendaMode('day');}} className={controlButton}>I dag</button>
              <button type="button" onClick={() => goMonth(1)} disabled={currentIndex >= maxIndex} className={`${controlButton} w-11 px-0`} aria-label="Neste måned"><ChevronRight className="h-4 w-4" aria-hidden /></button>
            </div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-border">
            <div className="grid min-w-[314px] grid-cols-7 gap-px bg-border">
              {WEEKDAYS.map(label => <div key={label} className="bg-muted px-1 py-2 text-center text-xs font-medium text-muted-foreground">{label}</div>)}
              {grid.map(cell => {
                const count = counts.get(cell.key) ?? 0;
                const selected = !showUpcoming && cell.key === selectedKey;
                const cellIndex = monthIndex(cell.year,cell.month);
                const disabled = cellIndex < minIndex || cellIndex > maxIndex;
                const isToday = cell.key === todayKey;
                return (
                  <button key={cell.key} type="button" disabled={disabled}
                    onClick={() => {setSelectedKey(cell.key);setAgendaMode('day');if(!cell.inMonth){setYear(cell.year);setMonth(cell.month);}}}
                    aria-pressed={selected} aria-current={isToday ? 'date' : undefined}
                    aria-label={`${formatDayHeading(cell.key)}, ${count === 1 ? '1 hendelse' : `${count} hendelser`}`}
                    className={cn('min-h-11 min-w-11 bg-card px-1 py-1.5 text-left transition-colors hover:bg-muted focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand disabled:opacity-40 motion-reduce:transition-none sm:min-h-16',
                      !cell.inMonth && 'bg-muted/40 text-muted-foreground', selected && 'bg-brand/10 ring-1 ring-inset ring-brand')}>
                    <span className={cn('inline-flex h-6 w-6 items-center justify-center rounded-full text-sm',isToday && 'bg-brand font-semibold text-brand-foreground')}>{cell.day}</span>
                    {count > 0 ? <span aria-hidden className="mt-1 flex flex-wrap gap-0.5">{Array.from({length:Math.min(count,3)}).map((_,i)=><span key={i} className="h-1.5 w-1.5 rounded-full bg-brand-accent" />)}</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{monthEvents.length} {monthEvents.length === 1 ? 'hendelse' : 'hendelser'} denne måneden · velg en dato for detaljer</p>
        </SurfaceCard>


      </div>

      <SurfaceCard padded={false} className="flex flex-col gap-2 p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <a href={webcalUrl} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-medium text-brand-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"><CalendarPlus className="h-4 w-4 shrink-0" aria-hidden /> Abonner på kalender</a>
        <a href={icsHttpsUrl} className={`${controlButton} gap-2`}><Download className="h-4 w-4 shrink-0" aria-hidden /> Last ned .ics</a>
        <a href={stortingetIcsUrl} className="inline-flex min-h-11 items-center justify-center text-sm text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Full historikk fra Stortinget</a>
      </SurfaceCard>
    </div>
  );
}
