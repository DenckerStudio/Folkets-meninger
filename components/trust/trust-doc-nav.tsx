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
      <ul
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 pt-0.5 [scrollbar-width:thin] sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        {items.map((item) => {
          const active = isTrustDocNavActive(pathname, item.href);
          return (
            <li key={item.href} className="shrink-0 snap-start sm:shrink">
              <Link
                href={item.href}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full border px-3.5 text-sm font-medium transition-colors sm:px-4',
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