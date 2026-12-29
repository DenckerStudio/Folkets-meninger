import type { MouseEvent } from 'react';

type CloseFn = () => void;

/**
 * Close the mobile menu when the user activates an in-panel navigation link.
 * Attach to the menu panel (`onClick`); pathname change still closes via `useCloseMobileMenuOnPathname`.
 */
export function closeMobileMenuOnNavigateClick(
  event: MouseEvent<HTMLElement>,
  close: CloseFn,
) {
  if (event.defaultPrevented) return;
  const anchor = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>(
    'a[href]',
  );
  if (!anchor) return;
  const href = anchor.getAttribute('href');
  if (!href || href.startsWith('#')) return;
  close();
}