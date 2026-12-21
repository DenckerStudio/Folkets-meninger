'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

type OpenPayloadCmsLinkProps = {
  href: string;
  external: boolean;
};

export function OpenPayloadCmsLink({ href, external }: OpenPayloadCmsLinkProps) {
  return (
    <Link
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-3',
        'text-sm font-medium text-foreground hover:bg-muted/60',
      )}
    >
      <span>Åpne i Payload CMS</span>
      {external ? (
        <ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      ) : null}
    </Link>
  );
}