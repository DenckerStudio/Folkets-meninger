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
}: AdminAnimatedTabsProps) {
  const panelIdFor = (tabId: string) =>
    getPanelId ? getPanelId(tabId) : `${idPrefix}-${tabId}-panel`;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'flex gap-1 rounded-2xl border border-border bg-muted/40 p-1',
        className,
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
        {tabs.map((tab) => {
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
                'inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm font-medium transition-colors',
                active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                tabClassName,
              )}
            >
              {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden /> : null}
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </AnimatedBackground>
    </div>
  );
}