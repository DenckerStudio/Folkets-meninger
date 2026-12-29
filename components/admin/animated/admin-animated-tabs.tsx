'use client';

/**
 * Animated Tabs (21st.dev / ibelick, tilpasset fm-admin)
 * https://21st.dev/@ibelick/components/animated-tabs
 * Lisens: MIT — components/admin/animated/licenses/LICENSE-animated-tabs
 */
import type { ComponentType } from 'react';
import { AnimatedBackground } from '@/components/admin/animated/animated-background';
import { ADMIN_TAB_SPRING } from '@/components/admin/animated/motion-constants';
import { cn } from '@/lib/utils';

export type AdminAnimatedTab = {
  id: string;
  label: string;
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
};

type AdminAnimatedTabsProps = {
  tabs: readonly AdminAnimatedTab[];
  activeId: string;
  onSelect: (id: string) => void;
  ariaLabel?: string;
  idPrefix?: string;
  layoutId?: string;
  className?: string;
  tabClassName?: string;
  /** Standard: `${idPrefix}-${tabId}-panel` */
  getPanelId?: (tabId: string) => string;
  /** Når false: faner scroller horisontalt (Statistikk mobil) i stedet for å dele bredde. */
  stretchTabs?: boolean;
};

export function AdminAnimatedTabs({
  tabs,
  activeId,
  onSelect,
  ariaLabel,
  idPrefix = 'tab',
  className,
  tabClassName,
  getPanelId,
  stretchTabs = true,
}: AdminAnimatedTabsProps) {
  const panelIdFor = (tabId: string) =>
    getPanelId ? getPanelId(tabId) : `${idPrefix}-${tabId}-panel`;

  const tabButtons = tabs.map((tab) => {
          const active = tab.id === activeId;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              data-id={tab.id}
              data-testid={`${idPrefix}-tab-${tab.id}`}
              type="button"
              role="tab"
              id={`${idPrefix}-${tab.id}`}
              aria-selected={active}
              aria-controls={panelIdFor(tab.id)}
              className={cn(
                'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium transition-colors',
                stretchTabs
                  ? 'min-w-0 flex-1 whitespace-nowrap px-3'
                  : 'max-w-[10.5rem] shrink-0 flex-none px-2.5 max-md:whitespace-nowrap md:max-w-none md:whitespace-normal md:px-3',
                active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                tabClassName,
              )}
            >
              {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden /> : null}
              <span className={cn(stretchTabs ? 'truncate' : 'truncate max-md:max-w-full md:whitespace-normal')}>
                {tab.label}
              </span>
            </button>
          );
  });

  const tabList = (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'gap-1 rounded-2xl border border-border bg-muted/40 p-1',
        stretchTabs
          ? 'flex min-w-0 max-w-full'
          : 'inline-flex w-max max-w-none flex-nowrap md:flex md:w-full md:max-w-full md:flex-wrap',
        !stretchTabs ? undefined : className,
      )}
    >
      <AnimatedBackground
        defaultValue={activeId}
        onValueChange={(id) => {
          if (id) onSelect(id);
        }}
        className="rounded-xl bg-card shadow-sm"
        transition={ADMIN_TAB_SPRING}
      >
        {tabButtons}
      </AnimatedBackground>
    </div>
  );

  if (!stretchTabs) {
    return (
      <div
        className={cn(
          'min-w-0 w-full max-w-full overflow-x-auto [-webkit-overflow-scrolling:touch] md:overflow-visible',
          className,
        )}
      >
        {tabList}
      </div>
    );
  }

  return tabList;
}