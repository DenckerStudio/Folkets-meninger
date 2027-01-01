'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import {
  SAK_PAGE_TAB_IDS,
  SAK_PAGE_TAB_LABELS,
  SAK_PAGE_TABS_HIDDEN_UNTIL_CONTENT,
  sakPageTabFromLocationHash,
  visibleSakPageTabIds,
  type SakPageTabId,
} from '@/lib/sak/sak-page-tabs';
import { SAK_TAB_NAVIGATE_EVENT, type SakTabNavigateDetail } from '@/lib/sak/sak-tab-navigate';

const SAK_TAB_URL_EVENT = 'sak-tab-url-sync';

function isSakPageTabId(value: string): value is SakPageTabId {
  return (SAK_PAGE_TAB_IDS as readonly string[]).includes(value);
}

function readTabFromQuery(searchParams: URLSearchParams): SakPageTabId | null {
  const raw = searchParams.get('fane')?.trim().toLowerCase();
  if (raw && isSakPageTabId(raw)) return raw;
  return null;
}

function readTabFromWindow(): SakPageTabId {
  if (typeof window === 'undefined') return 'oversikt';
  const params = new URLSearchParams(window.location.search);
  const fromQuery = readTabFromQuery(params);
  if (fromQuery) return fromQuery;
  if (params.get('fane')?.trim()) return 'oversikt';
  if (params.get('dokument')?.trim()) return 'dokumenter';
  const legacy = sakPageTabFromLocationHash(window.location.hash);
  return legacy ?? 'oversikt';
}

function subscribeToTabUrl(onStoreChange: () => void): () => void {
  window.addEventListener('popstate', onStoreChange);
  window.addEventListener('hashchange', onStoreChange);
  window.addEventListener(SAK_TAB_URL_EVENT, onStoreChange);
  return () => {
    window.removeEventListener('popstate', onStoreChange);
    window.removeEventListener('hashchange', onStoreChange);
    window.removeEventListener(SAK_TAB_URL_EVENT, onStoreChange);
  };
}

function notifyTabUrlChange(): void {
  window.dispatchEvent(new Event(SAK_TAB_URL_EVENT));
}

function replaceTabInUrl(pathname: string, searchParams: URLSearchParams, tabId: SakPageTabId): string {
  const params = new URLSearchParams(searchParams.toString());
  if (tabId === 'oversikt') {
    params.delete('fane');
  } else {
    params.set('fane', tabId);
  }
  if (tabId !== 'dokumenter') params.delete('dokument');
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export { navigateToSakTab } from '@/lib/sak/sak-tab-navigate';

const DEFAULT_HIDDEN = new Set<SakPageTabId>(SAK_PAGE_TABS_HIDDEN_UNTIL_CONTENT);

export function SakPageTabs({
  initialTab,
  hiddenTabIds = DEFAULT_HIDDEN,
  oversikt,
  argumenter = null,
  dokumenter,
  stortinget,
  diskusjon,
  konsekvens,
}: {
  initialTab: SakPageTabId;
  hiddenTabIds?: ReadonlySet<SakPageTabId>;
  oversikt: ReactNode;
  argumenter?: ReactNode;
  dokumenter: ReactNode;
  stortinget: ReactNode;
  diskusjon: ReactNode;
  konsekvens: ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const reducedMotion = usePrefersReducedMotion();
  const searchParamsSnapshot = searchParams.toString();

  const rawActive = useSyncExternalStore(
    subscribeToTabUrl,
    readTabFromWindow,
    () => initialTab,
  );

  const replaceTabInBrowser = useCallback(
    (tabId: SakPageTabId) => {
      if (hiddenTabIds.has(tabId)) return;
      const params = new URLSearchParams(searchParamsSnapshot);
      const href = replaceTabInUrl(pathname, params, tabId);
      window.history.replaceState(window.history.state, '', href);
      notifyTabUrlChange();
    },
    [hiddenTabIds, pathname, searchParamsSnapshot],
  );

  useEffect(() => {
    if (readTabFromQuery(searchParams)) return;
    const legacy = sakPageTabFromLocationHash(window.location.hash);
    if (legacy && !hiddenTabIds.has(legacy)) {
      replaceTabInBrowser(legacy);
    }
  }, [hiddenTabIds, replaceTabInBrowser, searchParams]);

  useEffect(() => {
    const onSakTabNavigate = (event: Event) => {
      const tabId = (event as CustomEvent<SakTabNavigateDetail>).detail?.tabId;
      if (!tabId || !isSakPageTabId(tabId) || hiddenTabIds.has(tabId)) return;
      replaceTabInBrowser(tabId);
    };
    window.addEventListener(SAK_TAB_NAVIGATE_EVENT, onSakTabNavigate);
    return () => window.removeEventListener(SAK_TAB_NAVIGATE_EVENT, onSakTabNavigate);
  }, [hiddenTabIds, replaceTabInBrowser]);

  useEffect(() => {
    if (!hiddenTabIds.has(rawActive)) return;
    const params = new URLSearchParams(searchParamsSnapshot);
    const href = replaceTabInUrl(pathname, params, 'oversikt');
    window.history.replaceState(window.history.state, '', href);
    notifyTabUrlChange();
  }, [hiddenTabIds, pathname, rawActive, searchParamsSnapshot]);

  const tabOrder = useMemo(() => visibleSakPageTabIds(hiddenTabIds), [hiddenTabIds]);
  const active = hiddenTabIds.has(rawActive) ? 'oversikt' : rawActive;

  const panels: Record<SakPageTabId, ReactNode> = {
    oversikt,
    argumenter,
    dokumenter,
    stortinget,
    diskusjon,
    konsekvens,
  };

  return (
    <div className="space-y-6">
      <AnimatePresence mode="wait">
        {tabOrder.map((id) =>
          active === id ? (
            <motion.section
              key={id}
              id={`sak-fane-${id}`}
              role="region"
              aria-label={SAK_PAGE_TAB_LABELS[id]}
              tabIndex={-1}
              className="scroll-mt-below-sak-tabs space-y-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              {panels[id]}
            </motion.section>
          ) : null,
        )}
      </AnimatePresence>
    </div>
  );
}