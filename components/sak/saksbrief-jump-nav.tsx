'use client';

import { cn } from '@/lib/utils';

export type SaksbriefJumpLink = {
  id: string;
  label: string;
};

const linkClass =
  'inline-flex min-h-11 shrink-0 snap-start items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-foreground shadow-sm transition-colors hover:border-brand/30 hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

export function SaksbriefJumpNav({
  links,
  className,
}: {
  links: SaksbriefJumpLink[];
  className?: string;
}) {
  if (links.length < 2) return null;

  return (
    <nav
      aria-label="Hopp til deler av saksbriefen"
      className={cn('relative -mx-1', className)}
    >
      <div className="flex gap-2 overflow-x-auto px-1 pb-1 snap-x snap-mandatory scrollbar-thin">
        {links.map((link) => (
          <a key={link.id} href={`#${link.id}`} className={linkClass}>
            {link.label}
          </a>
        ))}
      </div>
    </nav>
  );
}