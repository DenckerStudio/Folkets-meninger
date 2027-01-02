import Link from 'next/link';
import { Calendar, ExternalLink } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { PageHeader } from '@/components/page-header';
import { HearingDeadline, HearingStatus } from '@/components/horinger/hearing-status';
import { getHearingDisplay } from '@/lib/horinger/display';
import {
  formatStortingetDateTime,
  getHoringTitle,
  getHoringSubtitle,
  type StortingetHoring,
} from '@/lib/stortinget-horinger';

const secondaryAction = 'inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

export function HearingDetailOverview({ hearing, now }: { hearing: StortingetHoring; now?: Date }) {
  const display = getHearingDisplay(hearing, now);
  const title = getHoringTitle(hearing);
  const subtitle = getHoringSubtitle(hearing);
  const hasDetails = display.deadlineDate || display.kind === 'open' || display.kind === 'planned' ||
    (!hearing.skriftlig && display.applicationDeadlineDate) || hearing.status_info_tekst?.trim() ||
    display.sessions.length > 0 || display.startDate;
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.52fr)]">
      <SurfaceCard padded={false} className="min-w-0 space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <HearingStatus display={display} />
          {hearing.komite?.navn ? <span className="text-sm text-muted-foreground">{hearing.komite.navn}</span> : null}
          {hearing.skriftlig != null ? (
            <span className="text-xs text-muted-foreground">{hearing.skriftlig ? 'Skriftlig høring' : 'Muntlig høring'}</span>
          ) : null}
        </div>
        <PageHeader title={title} description={subtitle && subtitle !== title ? subtitle : undefined} className="break-words" />
        {hasDetails ? <div className="space-y-3 border-t border-border pt-4">
          <HearingDeadline display={display} />
          {!hearing.skriftlig && display.applicationDeadlineDate ? (
            <p className="flex items-start gap-2 text-sm">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <span><span className="font-medium">Søknadsfrist (muntlig): </span>{display.applicationDeadlineDate}</span>
            </p>
          ) : null}
          {display.kind === 'planned' && !display.deadlineDate ? <p className="text-sm text-muted-foreground">Stortinget publiserer fristen når den er klar.</p> : null}
          {hearing.status_info_tekst?.trim() ? <p className="break-words text-sm text-muted-foreground">{hearing.status_info_tekst.trim()}</p> : null}
          {display.sessions.length === 0 && display.startDate ? (
            <p className="flex items-start gap-2 text-sm text-muted-foreground"><Calendar className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Høringsdato: {display.startDate}</p>
          ) : null}
          {display.sessions.length > 0 ? (
            <div>
              <h2 className="mb-2 text-sm font-semibold">Høringstidspunkter</h2>
              <ul className="space-y-2">
                {display.sessions.map((session, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Calendar className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    <span>{formatStortingetDateTime(session.tidspunkt) ?? 'Tidspunkt ikke oppgitt'}{session.sted ? ` · ${session.sted}` : ''}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div> : null}
      </SurfaceCard>
      <SurfaceCard padded={false} className="min-w-0 space-y-3 self-start p-4 sm:p-6">
        <h2 className="text-base font-semibold">Slik kan du bidra</h2>
        {display.officialSubmissionUrl ? (
          <>
            <p className="text-sm text-muted-foreground">Et offisielt innspill sendes direkte til Stortinget. Sjekk frist og tidspunkt i skjemaet.</p>
            <a href={display.officialSubmissionUrl} target="_blank" rel="noopener noreferrer"
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 text-center text-sm font-medium text-brand-foreground hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
              Send innspill til Stortinget <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
            </a>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Det er ikke bekreftet en åpen innspillsfrist. Se den offisielle høringen hos Stortinget.</p>
        )}
        <a href={display.officialPageUrl} target="_blank" rel="noopener noreferrer" className={`${secondaryAction} w-full`}>
          Høringen hos Stortinget <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
        </a>
        <div className="space-y-2 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground">Innspill i Folkets Meninger er offentlig synlige med navn, og sendes <strong>ikke</strong> til Stortinget.</p>
          {display.localCommentsAllowed ? <Link href="#innspill-fm" className={`${secondaryAction} w-full`}>Del innspill her</Link> : null}
        </div>
      </SurfaceCard>
    </div>
  );
}
