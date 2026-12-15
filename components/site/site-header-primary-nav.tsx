'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import type { PrimaryNavLink } from '@/lib/site-nav-links';
import { cn } from '@/lib/utils';
import { touchTargetLinkClass } from '@/lib/touch-target';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';

type SiteHeaderPrimaryNavProps = {
  links: PrimaryNavLink[];
  className?: string;
};

export function SiteHeaderPrimaryNav({ links, className }: SiteHeaderPrimaryNavProps) {
  const pathname = usePathname() ?? '';
  const reducedMotion = usePrefersReducedMotion();

  return (
    <ul className={cn('m-0 flex list-none items-center gap-0.5 p-0', className)}>
      {links.map((link) => {
        const active = link.isActive(pathname);
        return (
          <li key={link.href}>
            <Link
              href={link.href}
              className={cn(
                touchTargetLinkClass,
                'relative rounded-lg px-3 text-sm font-medium transition-colors duration-200',
                active
                  ? 'text-brand'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
              aria-current={active ? 'page' : undefined}
            >
              {active && !reducedMotion ? (
                <motion.span
                  layoutId="site-header-nav-active"
                  className="absolute inset-0 rounded-lg bg-brand/10"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              ) : active ? (
                <span className="absolute inset-0 rounded-lg bg-brand/10" aria-hidden />
              ) : null}
              <span className="relative z-[1]">{link.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}