import { cn } from '@/lib/utils';
import { touchTargetLinkClass } from '@/lib/touch-target';

/** Desktop text links in `LandingHeader` — semantic tokens for light/dark chrome. */
export const landingHeaderNavLinkClass = cn(
  touchTargetLinkClass,
  'hidden whitespace-nowrap px-3 text-sm font-medium text-foreground/70 transition-colors hover:text-brand-accent md:inline-flex',
);

export const landingHeaderNavLinkActiveClass = 'font-semibold text-brand-accent';