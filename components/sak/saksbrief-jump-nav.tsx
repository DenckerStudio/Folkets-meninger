'use client';

import { useEffect, useRef, useSyncExternalStore, type MouseEvent } from 'react';
import { applyMeasuredSakPageTabsHeight, clearSakPageTabsStickyHeight } from '@/lib/layout/site-chrome-css';
import { cn } from '@/lib/utils';
import { parseSakPageTabParam, type SakPageTabId } from '@/lib/sak/sak-page-tabs';
import { SAKSBRIEF_DOKUMENTER_ANCHOR_ID, sakPageTabPanelId } from '@/lib/sak/anchors';
import { useContextModuleValidity } from './use-context-module-validity';
import { waitForElementById } from '@/lib/sak/page-search-nav';

export type SaksbriefJumpLink = {
  id: string;
  label: string;
  href?: string;
  expiresAtMs?: number;
};

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  window.addEventListener('popstate', onChange);
  window.addEventListener('sak-tab-url-sync', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
    window.removeEventListener('popstate', onChange);
    window.removeEventListener('sak-tab-url-sync', onChange);
  };
}
function getLocation() {
  const params = new URLSearchParams(window.location.search);
  return JSON.stringify([window.location.hash.slice(1), params.get('fane') ?? (params.get('dokument') ? 'dokumenter' : null)]);
}
const serverLocation = () => '';

/** Local panel navigation uses the same URL store as the deferred panels.
 * Real hrefs remain available for keyboard, new-tab, no-JS and deep links. */
async function selectLocalSection(event: MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const url = new URL(event.currentTarget.href, window.location.href);
  if (url.origin !== window.location.origin || url.pathname !== window.location.pathname) return;
  const target = document.getElementById(url.hash.slice(1));
  if (!target) return;
  event.preventDefault();
  const next = url.pathname + url.search + url.hash;
  if (next !== window.location.pathname + window.location.search + window.location.hash) {
    window.history.pushState(window.history.state, '', next);
    window.dispatchEvent(new Event('sak-tab-url-sync'));
  }
  // The permanent lower anchor is the no-JS fallback. When JS is available,
  // scroll straight to the selected panel instead of the timeline/search above it.
  const selected = parseSakPageTabParam(url.searchParams.get('fane') ?? undefined);
  const panelId = url.hash === `#${SAKSBRIEF_DOKUMENTER_ANCHOR_ID}` && selected !== 'oversikt'
    ? sakPageTabPanelId(selected)
    : null;
  const panel = panelId ? await waitForElementById(panelId, { timeoutMs: 5000, pollMs: 40 }) : null;
  // If another selection was made during the transition, don't scroll back to the old one.
  if (window.location.pathname + window.location.search + window.location.hash !== next) return;
  (panel ?? target).scrollIntoView({
    block: 'start',
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
}

export function SaksbriefJumpNav({
  links,
  initialTab = 'oversikt',
  className,
}: {
  links: SaksbriefJumpLink[];
  initialTab?: SakPageTabId;
  className?: string;
}) {
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = navRef.current;
    if (!node) return;
    const root = document.documentElement;
    const update = () => applyMeasuredSakPageTabsHeight(root, node.getBoundingClientRect().height);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => { observer.disconnect(); clearSakPageTabsStickyHeight(root); };
  }, []);
  const location = useSyncExternalStore(subscribe, getLocation, serverLocation);
  const [hash, query] = location ? JSON.parse(location) as [string, string | null] : ['', null];
  const selectedTab = location ? parseSakPageTabParam(query ?? undefined) : initialTab;
  const contextValid = useContextModuleValidity(links.find(link => link.expiresAtMs != null)?.expiresAtMs);
  const visibleLinks = contextValid ? links : links.filter(link => link.expiresAtMs == null);
  if (visibleLinks.length < 2) return null;
  const activeId = visibleLinks.find((link) => link.id === hash)?.id ??
    visibleLinks.find((link) => link.id === selectedTab)?.id ?? (selectedTab === 'oversikt' ? visibleLinks[0]?.id : undefined);
  return (
    <nav aria-label="Hopp til deler av saksbriefen" ref={navRef} className={cn('sticky sticky-below-site-header z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85', className)}>
      <div className="flex gap-4 overflow-x-auto scrollbar-thin sm:gap-6">
        {visibleLinks.map((link) => (
          <a
            key={link.id}
            href={link.href ?? `#${link.id}`}
            onClick={selectLocalSection}
            aria-current={link.id === activeId ? 'location' : undefined}
            className={cn(
              'relative inline-flex min-h-11 shrink-0 items-center border-b-2 px-0.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors hover:text-brand',
              link.id === activeId ? 'border-brand text-brand' : 'border-transparent text-muted-foreground',
            )}
          >
            {link.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
