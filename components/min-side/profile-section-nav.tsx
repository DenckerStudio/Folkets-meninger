import React from 'react';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type ProfileSectionLink = {
  id: string;
  label: string;
  href: string;
  icon?: LucideIcon;
};

/** One set of real links on every screen, without hidden offscreen tabs or a second sidebar. */
export function ProfileSectionNav({
  label,
  activeId,
  items,
}: {
  label: string;
  activeId: string;
  items: readonly ProfileSectionLink[];
}) {
  return (
    <nav aria-label={label} className="rounded-2xl border border-border bg-card/80 p-1.5 sm:p-2">
      <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(135px,1fr))]">
        {items.map((item) => {
          const active = item.id === activeId;
          const Icon = item.icon;
          return (
            <li key={item.id} className="min-w-0">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-12 min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium leading-snug',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  'motion-safe:transition-colors',
                  active
                    ? 'bg-brand/10 font-semibold text-brand'
                    : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                )}
              >
                {Icon ? <Icon className="size-4 shrink-0" aria-hidden /> : null}
                <span className="min-w-0 break-words">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
