'use client';

import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { RssSubscribeModal, RssSubscribeModalTriggerIcon } from '@/components/rss/rss-subscribe-modal';
import { defaultRssFeedForPath, type RssFeedId } from '@/lib/rss/feeds';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

export type RssSubscribeButtonProps = {
  defaultFeed?: RssFeedId;
  /** Visible label; omit for icon-only (e.g. compact footer). */
  label?: string;
  showIcon?: boolean;
  className?: string;
  variant?: 'default' | 'landing' | 'footer';
  children?: ReactNode;
};

const VARIANT_CLASS: Record<NonNullable<RssSubscribeButtonProps['variant']>, string> = {
  default:
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted',
  landing:
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-2 text-sm font-medium text-[#00205b] transition-colors hover:text-[#ba0c2f]',
  footer:
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-md text-sm font-medium text-[#001433]/70 transition-colors hover:text-[#ba0c2f]',
};

export function RssSubscribeButton({
  defaultFeed,
  label = 'Følg via RSS',
  showIcon = true,
  className,
  variant = 'default',
  children,
}: RssSubscribeButtonProps) {
  const pathname = usePathname() ?? '/';
  const resolvedDefault = defaultFeed ?? defaultRssFeedForPath(pathname);
  const [open, setOpen] = useState(false);
  const [openGeneration, setOpenGeneration] = useState(0);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpenGeneration((value) => value + 1);
          setOpen(true);
        }}
        className={cn(VARIANT_CLASS[variant], VURDER_FOCUS_RING, className)}
        aria-haspopup="dialog"
      >
        {children ?? (
          <>
            {showIcon ? <RssSubscribeModalTriggerIcon /> : null}
            {label}
          </>
        )}
      </button>
      <RssSubscribeModal
        open={open}
        onClose={() => setOpen(false)}
        defaultFeed={resolvedDefault}
        openGeneration={openGeneration}
      />
    </>
  );
}