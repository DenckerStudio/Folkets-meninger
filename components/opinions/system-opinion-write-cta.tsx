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
    <div className="border-t border-border bg-brand-soft/30 px-6 py-4">
      <Link
        href={composeHref(stortingetIssueId)}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-base font-semibold text-brand-foreground shadow-sm transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 sm:w-auto"
      >
        <PenLine className="h-5 w-5 shrink-0" aria-hidden />
        Enig? Uenig? Skriv din egen mening
      </Link>
    </div>
  );
}