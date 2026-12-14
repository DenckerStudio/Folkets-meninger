'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import type { SakSprakAlternate } from '@/lib/issue-translations/resolve-sak-sprak-view';
import { cn } from '@/lib/utils';

function buildSprakHref(
  pathname: string,
  searchParams: URLSearchParams,
  sprak: 'nb' | 'nn',
): string {
  const next = new URLSearchParams(searchParams.toString());
  if (sprak === 'nb') {
    next.delete('sprak');
  } else {
    next.set('sprak', sprak);
  }
  const query = next.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function SakSprakValg({
  showMachineTranslatedLabel,
  alternate,
  className,
}: {
  showMachineTranslatedLabel: boolean;
  alternate: SakSprakAlternate | null;
  className?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (!showMachineTranslatedLabel && !alternate) return null;

  return (
    <div className={cn('flex flex-wrap items-center gap-2 text-sm', className)}>
      {showMachineTranslatedLabel ? (
        <span className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
          Maskinoversatt
        </span>
      ) : null}
      {alternate ? (
        <Link
          href={buildSprakHref(pathname, searchParams, alternate.sprak)}
          className="min-h-11 inline-flex items-center rounded-lg px-1 font-medium text-brand underline-offset-4 hover:underline"
        >
          {alternate.label}
        </Link>
      ) : null}
    </div>
  );
}