import Link from 'next/link';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

type PollMethodologyLinkProps = {
  className?: string;
};

/** Diskret lenke fra avstemningsresultater til metodesiden. */
export function PollMethodologyLink({ className }: PollMethodologyLinkProps) {
  return (
    <Link
      href={routes.omMetode}
      className={cn(
        'inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground underline-offset-2 hover:text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
        className,
      )}
    >
      Slik regner vi tallene
    </Link>
  );
}