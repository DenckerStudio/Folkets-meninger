'use client';

import { type KeyboardEvent, useRef } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { PUBLISHING_STUDIO_TABS, PUBLISHING_STUDIO_TAB_LABELS, type PublishingStudioTab } from '@/lib/admin/publishing-studio/navigation';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type Props = {
  activeTab: PublishingStudioTab;
  id: string;
  onSelect: (tab: PublishingStudioTab) => void;
};

/** Delt mellom godkjenning, redigering og E2E. Piltaster flytter fokus; Enter velger. */
export function PublishingStudioTabBar({ activeTab, id, onSelect }: Props) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = PUBLISHING_STUDIO_TABS.length;
    let next: number;
    switch (event.key) {
      case 'ArrowRight': next = (index + 1) % count; break;
      case 'ArrowLeft': next = (index + count - 1) % count; break;
      case 'Home': next = 0; break;
      case 'End': next = count - 1; break;
      default: return;
    }
    event.preventDefault();
    buttons.current[next]?.focus();
  }

  return (
    <div
      className="min-w-0 -mx-1 flex gap-1 overflow-x-auto rounded-xl border border-border bg-muted/40 p-1 sm:mx-0"
      role="tablist"
      aria-label="Publiseringsstudio"
    >
      {PUBLISHING_STUDIO_TABS.map((tab, index) => {
        const selected = activeTab === tab;
        return (
          <button
            key={tab}
            ref={(node) => { buttons.current[index] = node; }}
            id={`${id}-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${id}-panel`}
            tabIndex={selected ? 0 : -1}
            onKeyDown={(event) => moveFocus(event, index)}
            onClick={() => { if (!selected) onSelect(tab); }}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium',
              VURDER_FOCUS_RING,
              selected ? 'bg-card text-brand shadow-sm' : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
            )}
          >
            {tab === 'godkjenning' ? <ClipboardCheck className="size-4" aria-hidden /> : null}
            {PUBLISHING_STUDIO_TAB_LABELS[tab]}
          </button>
        );
      })}
    </div>
  );
}
