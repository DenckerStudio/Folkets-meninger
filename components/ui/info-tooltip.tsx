'use client';

import { useId, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Touch/pen focus can open a tooltip between pointer-down and click. Toggle against
 * the pointer-down state, not that intermediate focus state. Mouse and keyboard
 * activation retain the existing toggle behavior. */
export function nextInfoTooltipOpen(open: boolean, touchBeforeFocus: boolean | null): boolean {
  return !(touchBeforeFocus ?? open);
}

type InfoTooltipProps = {
  label: string;
  description: string;
  className?: string;
  side?: 'top' | 'bottom';
  /** `start` anchors left on mobile and centers from `sm`; `center` always centers on the icon. */
  align?: 'start' | 'center';
};

export function InfoTooltip({
  label,
  description,
  className,
  side = 'top',
  align = 'start',
}: InfoTooltipProps) {
  const tooltipId = useId();
  const [open, setOpen] = useState(false);
  const touchBeforeFocus = useRef<boolean | null>(null);

  return (
    <span className={cn('relative inline-flex items-center', className)}>
      <button
        type="button"
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Hva betyr ${label}?`}
        aria-describedby={open ? tooltipId : undefined}
        onPointerDown={(event) => {
          touchBeforeFocus.current = event.pointerType === 'touch' || event.pointerType === 'pen' ? open : null;
        }}
        onPointerCancel={() => { touchBeforeFocus.current = null; }}
        onClick={() => {
          const beforeFocus = touchBeforeFocus.current;
          touchBeforeFocus.current = null;
          setOpen(prev => nextInfoTooltipOpen(prev, beforeFocus));
        }}
        onBlur={() => {
          touchBeforeFocus.current = null;
          setOpen(false);
        }}
        onPointerEnter={event => { if (event.pointerType === 'mouse') setOpen(true); }}
        onPointerLeave={event => { if (event.pointerType === 'mouse') setOpen(false); }}
        onFocus={() => setOpen(true)}
        onKeyDown={event => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation();
            event.preventDefault();
            setOpen(false);
          }
        }}
      >
        <Info className="h-3.5 w-3.5" aria-hidden />
      </button>
      <span
        id={tooltipId}
        role="tooltip"
        className={cn(
          'pointer-events-none absolute z-50 w-[min(16rem,calc(100vw-2.5rem))] max-w-[min(16rem,calc(100vw-2.5rem))] rounded-lg border border-border bg-popover px-3 py-2 text-xs leading-relaxed break-words text-popover-foreground shadow-lg motion-safe:transition-opacity',
          side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2',
          align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0 sm:left-1/2 sm:-translate-x-1/2',
          open ? 'opacity-100' : 'invisible opacity-0',
        )}
      >
        {description}
      </span>
    </span>
  );
}

type LabeledWithTooltipProps = {
  label: string;
  tooltip?: string | null;
  showTooltip: boolean;
  children: React.ReactNode;
  className?: string;
};

export function LabeledWithTooltip({
  label,
  tooltip,
  showTooltip,
  children,
  className,
}: LabeledWithTooltipProps) {
  return (
    <div className={className}>
      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        <span>{label}</span>
        {showTooltip && tooltip ? <InfoTooltip label={label} description={tooltip} /> : null}
      </div>
      <div className="mt-1">{children}</div>
    </div>
  );
}
