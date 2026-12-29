'use client';

/**
 * Animated Tabs (21st.dev / ibelick, tilpasset fm-admin)
 * https://21st.dev/@ibelick/components/animated-tabs
 * Lisens: MIT — components/admin/animated/licenses/LICENSE-animated-tabs
 */
import { AnimatedBackground } from '@/components/admin/animated/animated-background';
import { ADMIN_TAB_SPRING } from '@/components/admin/animated/motion-constants';
import { cn } from '@/lib/utils';

export type AdminAnimatedTab = {
  id: string;
  label: string;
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
};

export function AdminAnimatedTabs({
  tabs,
  activeId,
  onSelect,
  ariaLabel,
  idPrefix = 'tab',
  className,
  tabClassName,
}: AdminAnimatedTabsProps) {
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
          return (
            <button
              key={tab.id}
              data-id={tab.id}
              data-testid={`${idPrefix}-tab-${tab.id}`}
              type="button"
              role="tab"
              id={`${idPrefix}-${tab.id}`}
              aria-selected={active}
              className={cn(
                'inline-flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-xl px-3 text-sm font-medium transition-colors',
                active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                tabClassName,
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </AnimatedBackground>
    </div>
  );
}