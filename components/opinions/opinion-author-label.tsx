import type { OpinionListItem } from '@/lib/opinions/types';
import { DEBATE_SUMMARY_SOURCE_LABEL } from '@/lib/research/debate-summaries/constants';
import { cn } from '@/lib/utils';

type OpinionAuthorLabelProps = {
  opinion: Pick<OpinionListItem, 'systemGenerated' | 'sourceLabel' | 'authorName'>;
  className?: string;
};

export function OpinionAuthorLabel({ opinion, className }: OpinionAuthorLabelProps) {
  if (opinion.systemGenerated) {
    const source =
      opinion.sourceLabel?.trim() === DEBATE_SUMMARY_SOURCE_LABEL || !opinion.sourceLabel?.trim()
        ? DEBATE_SUMMARY_SOURCE_LABEL
        : opinion.sourceLabel.trim();
    return (
      <p className={cn('text-sm text-muted-foreground', className)}>
        <span className="font-medium text-foreground">
          Systemgenerert<span aria-hidden> · </span>
          <span className="font-normal">{source}</span>
        </span>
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