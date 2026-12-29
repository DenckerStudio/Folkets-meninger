'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  isTrustDocNavActive,
  TRUST_DOC_NAV_ITEMS,
  TRUST_DOC_STEMME_PLUS_ITEM,
} from '@/lib/trust/trust-doc-nav';
import { cn } from '@/lib/utils';

type TrustDocNavProps = {
  ariaLabel: string;
  hideStemmePlusLink: boolean;
};

export function TrustDocNav({ ariaLabel, hideStemmePlusLink }: TrustDocNavProps) {
  const pathname = usePathname() ?? '';
  const items = hideStemmePlusLink
    ? TRUST_DOC_NAV_ITEMS
    : [TRUST_DOC_STEMME_PLUS_ITEM, ...TRUST_DOC_NAV_ITEMS];

  return (
    <nav aria-label={ariaLabel}>
      <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap">
        {items.map((item) => {
          const active = isTrustDocNavActive(pathname, item.href);
          return (
            <li key={item.href} className="min-w-0 sm:shrink-0">
              <Link
                href={item.href}
                className={cn(
                  'flex min-h-11 w-full items-center justify-center rounded-full border px-3 py-2 text-center text-sm font-medium leading-snug transition-colors sm:inline-flex sm:w-auto sm:justify-start sm:px-4',
                  active
                    ? 'border-brand/30 bg-brand text-brand-foreground shadow-sm'
                    : 'border-border bg-card text-foreground hover:border-brand/25 hover:bg-muted/60',
                )}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}