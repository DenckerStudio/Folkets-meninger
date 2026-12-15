import type { OpinionListItem } from '@/lib/opinions/types';
import { cn } from '@/lib/utils';

type OpinionAuthorLabelProps = {
  opinion: Pick<OpinionListItem, 'systemGenerated' | 'sourceLabel' | 'authorName'>;
  className?: string;
};

export function OpinionAuthorLabel({ opinion, className }: OpinionAuthorLabelProps) {
  if (opinion.systemGenerated) {
    return (
      <p className={cn('text-sm text-muted-foreground', className)}>
        <span className="mr-2 inline-flex min-h-6 items-center rounded-full border border-border bg-muted px-2.5 text-xs font-semibold uppercase tracking-wide text-foreground">
          Systemgenerert
        </span>
        {opinion.sourceLabel ? (
          <span className="font-medium text-foreground">{opinion.sourceLabel}</span>
        ) : (
          <span>Uten brukerprofil</span>
        )}
      </p>
    );
  }

  return (
    <p className={cn('text-sm text-muted-foreground', className)}>
      {opinion.authorName ? (
        <>
          Delt av <span className="font-medium text-foreground">{opinion.authorName}</span>
        </>
      ) : (
        'Delt av en innbygger'
      )}
    </p>
  );
}