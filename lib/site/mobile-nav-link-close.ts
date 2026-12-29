import type { PointerEvent as ReactPointerEvent } from 'react';

type CloseFn = () => void;

/**
 * Touch-friendly close handlers for in-drawer Next.js links.
 * Some mobile browsers defer or drop click after soft navigation; pointerdown
 * closes the overlay immediately while navigation proceeds.
 */
export function mobileNavLinkCloseHandlers(close: CloseFn) {
  return {
    onClick: close,
    onPointerDown: (event: ReactPointerEvent<HTMLAnchorElement>) => {
      if (event.pointerType !== 'touch' || event.button !== 0) return;
      close();
    },
  };
}