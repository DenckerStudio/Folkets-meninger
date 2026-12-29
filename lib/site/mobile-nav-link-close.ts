import type { MouseEvent } from 'react';

type CloseFn = () => void;

function isModifiedNavigationClick(event: MouseEvent<HTMLElement>): boolean {
  if (event.button !== 0) return true;
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

/**
 * Close the mobile menu when the user activates an in-panel navigation link.
 * Attach to the menu panel (`onClick`); pathname change still closes via `useCloseMobileMenuOnPathname`.
 *
 * Does not inspect `defaultPrevented` — Next.js `<Link>` prevents default on internal navigation
 * before the event bubbles to the menu panel.
 */
export function closeMobileMenuOnNavigateClick(
  event: MouseEvent<HTMLElement>,
  close: CloseFn,
) {
  if (isModifiedNavigationClick(event)) return;

  const anchor = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>(
    'a[href]',
  );
  if (!anchor) return;
  const href = anchor.getAttribute('href');
  if (!href || href.startsWith('#')) return;
  if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;

  close();
}