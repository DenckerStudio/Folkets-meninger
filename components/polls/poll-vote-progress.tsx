import {
  pollVoteProgressFilledSegments,
  pollVoteProgressMaxSegments,
  pollVoteProgressMessage,
  pollVoteProgressPhase,
} from '@/lib/polls/poll-vote-progress';
import { cn } from '@/lib/utils';

type PollVoteProgressProps = {
  total: number;
  votingOpen: boolean;
  className?: string;
  /** Forside-hero bruker mørk tekst på lys flate. */
  tone?: 'default' | 'hero';
};

export function PollVoteProgress({
  total,
  votingOpen,
  className,
  tone = 'default',
}: PollVoteProgressProps) {
  const phase = pollVoteProgressPhase(total, votingOpen);
  const message = pollVoteProgressMessage(total, votingOpen);

  if (phase === 'revealed') {
    return (
      <p
        className={cn(
          'text-sm text-muted-foreground',
          tone === 'hero' && 'text-xs text-[#001433]/70',
          className,
        )}
      >
        {message}
      </p>
    );
  }

  const filled = pollVoteProgressFilledSegments(total);
  const max = pollVoteProgressMaxSegments();
  const textClass =
    tone === 'hero' ? 'text-xs text-[#001433]/70' : 'text-sm text-muted-foreground';
  const trackClass = tone === 'hero' ? 'bg-[#00205b]/12' : 'bg-muted';
  const fillClass = tone === 'hero' ? 'bg-[#00205b]' : 'bg-brand';

  return (
    <div className={cn('space-y-2', className)}>
      <p className={textClass}>{message}</p>
      <div
        className="flex gap-1"
        role="progressbar"
        aria-valuenow={filled}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={message}
      >
        {Array.from({ length: max }, (_, index) => (
          <span
            key={index}
            className={cn(
              'block h-1.5 min-w-0 flex-1 rounded-full motion-reduce:transition-none',
              index < filled ? fillClass : trackClass,
            )}
          />
        ))}
      </div>
    </div>
  );
}