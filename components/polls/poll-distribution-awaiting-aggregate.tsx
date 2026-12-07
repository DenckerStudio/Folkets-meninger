import { PollVoteProgress } from '@/components/polls/poll-vote-progress';
import { cn } from '@/lib/utils';

type PollDistributionAwaitingAggregateNoteProps = {
  total: number;
  votingOpen: boolean;
  className?: string;
  tone?: 'default' | 'hero';
};

/** Når fordeling ikke kan vises ennå (under k), med fremdrift mot terskelen. */
export function PollDistributionAwaitingAggregateNote({
  total,
  votingOpen,
  className,
  tone = 'default',
}: PollDistributionAwaitingAggregateNoteProps) {
  return (
    <PollVoteProgress total={total} votingOpen={votingOpen} className={cn(className)} tone={tone} />
  );
}