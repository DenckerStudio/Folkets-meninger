'use client';

import { Popover } from '@base-ui/react/popover';
import { Bell, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { AdminInbox } from './admin-inbox';
import { useAdminInbox } from './use-admin-inbox';

const BELL = 'relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none';
const CLOSE = 'inline-flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

export function AdminNotificationsBell({ fixture = false }: { fixture?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const isMobile = useIsMobile();
  const inbox = useAdminInbox(open, 12, fixture);
  const { count } = inbox;
  useEffect(() => {
    if (count === null || fixture) return;
    const badge = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (count > 0) void badge.setAppBadge?.(count).catch(() => undefined);
    else void badge.clearAppBadge?.().catch(() => undefined);
  }, [count, fixture]);
  const label = count && count > 0 ? 'Admin-varsler, ' + count + (count === 1 ? ' ulest' : ' uleste') : 'Admin-varsler';
  const trigger = <><Bell className="size-5" aria-hidden />{count !== null && count > 0 && <span aria-hidden className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-background bg-brand px-1 text-[10px] font-bold leading-none text-brand-foreground">{count > 99 ? '99+' : count}</span>}</>;
  const content = <AdminInbox inbox={inbox} compact onNavigate={() => setOpen(false)} />;
  return isMobile ? <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger aria-label={label} className={BELL}>{trigger}</SheetTrigger>
    <SheetContent side="bottom" showCloseButton={false} className="z-[90] data-[side=bottom]:h-[min(86dvh,44rem)] max-h-[calc(100dvh_-_env(safe-area-inset-top)_-_0.75rem)] gap-0 overflow-hidden rounded-t-3xl border border-border bg-card p-0 pb-[env(safe-area-inset-bottom)] motion-reduce:transition-none">
      <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-border" aria-hidden />
      <div className="flex shrink-0 items-start justify-between gap-2 px-4 pt-3">
        <div><SheetTitle className="text-lg font-semibold">Admin-varsler</SheetTitle><SheetDescription>Lesestatus deles med administratorteamet.</SheetDescription></div>
        <SheetClose className={CLOSE} aria-label="Lukk admin-varsler"><X className="size-5" aria-hidden /></SheetClose>
      </div>
      {content}
    </SheetContent>
  </Sheet> : <Popover.Root open={open} onOpenChange={setOpen} modal="trap-focus">
    <Popover.Trigger aria-label={label} className={BELL}>{trigger}</Popover.Trigger>
    <Popover.Portal><Popover.Positioner align="end" sideOffset={8} collisionPadding={8} positionMethod="fixed" className="z-[90]">
      <Popover.Popup className="flex max-h-[min(42rem,var(--available-height))] w-[min(30rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-xl outline-none transition-[opacity,transform] duration-150 data-starting-style:-translate-y-1 data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none">
        <div className="flex shrink-0 items-start justify-between gap-2 px-4 pt-4">
          <div><Popover.Title className="text-lg font-semibold">Admin-varsler</Popover.Title><Popover.Description className="text-sm text-muted-foreground">Lesestatus deles med administratorteamet.</Popover.Description></div>
          <Popover.Close className={CLOSE} aria-label="Lukk admin-varsler"><X className="size-5" aria-hidden /></Popover.Close>
        </div>
        {content}
      </Popover.Popup>
    </Popover.Positioner></Popover.Portal>
  </Popover.Root>;
}
