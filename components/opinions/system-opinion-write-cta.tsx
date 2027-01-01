import Link from 'next/link';
import { PenLine } from 'lucide-react';
import { routes } from '@/lib/routes';

type SystemOpinionWriteCtaProps = {
  stortingetIssueId: string | null;
};

function composeHref(stortingetIssueId: string | null): string {
  const trimmed = stortingetIssueId?.trim();
  if (trimmed) {
    return routes.folketsMeningerForSak(trimmed, { compose: true });
  }
  return `${routes.folketsMeninger}?compose=1`;
}

export function SystemOpinionWriteCta({ stortingetIssueId }: SystemOpinionWriteCtaProps) {
  return (
    <div className="border-t border-border bg-brand-soft/20 px-4 py-2 sm:px-5">
      <Link
        href={composeHref(stortingetIssueId)}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-brand/25 bg-card px-3 text-sm font-medium text-brand hover:bg-brand/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 sm:w-auto"
      >
        <PenLine className="h-5 w-5 shrink-0" aria-hidden />
        Enig? Uenig? Skriv din egen mening
      </Link>
    </div>
  );
}