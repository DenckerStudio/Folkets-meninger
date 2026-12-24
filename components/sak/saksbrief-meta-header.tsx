import { SakProcessingBadge } from '@/components/sak/sak-meta';
import type { SakStatusHighlight } from '@/lib/sak/sak-status-highlights';
import { sakNummerMetaSessionPart } from '@/lib/sak/sak-meta-display';
import { PartyInlinePlainText } from '@/components/saker/party-inline-plain-text';
import { cn } from '@/lib/utils';

export function SaksbriefMetaHeader({
  highlight,
  komiteName,
  sakNummer,
  sakSesjon,
  henvisning,
  className,
}: {
  highlight: SakStatusHighlight | null;
  komiteName: string | null;
  sakNummer: string | number | null | undefined;
  sakSesjon: string | null | undefined;
  henvisning: string | null;
  className?: string;
}) {
  const sakRef =
    sakNummer != null && String(sakNummer).trim()
      ? `Sak ${sakNummer}${sakSesjon?.trim() ? ` ${sakNummerMetaSessionPart(String(sakSesjon))}` : ''}`
      : null;

  return (
    <header className={cn('space-y-3', className)} aria-label="Saksbrief">
      <div className="flex flex-wrap items-center gap-2">
        {highlight ? (
          <SakProcessingBadge status={highlight.statusKind} size="sm" />
        ) : null}
        {komiteName ? (
          <span className="inline-flex items-center rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-xs font-medium text-foreground">
            {komiteName}
          </span>
        ) : null}
        {sakRef ? (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">{sakRef}</span>
        ) : null}
      </div>
      {henvisning ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          <span className="sr-only">Hva saken gjelder: </span>
          <PartyInlinePlainText text={henvisning} />
        </p>
      ) : null}
    </header>
  );
}