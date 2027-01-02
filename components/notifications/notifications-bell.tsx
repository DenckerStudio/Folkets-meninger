'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Popover } from '@base-ui/react/popover';
import { Bell, X } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useIsMobile } from '@/hooks/use-mobile';
import { loginWithNext } from '@/lib/safe-redirect';
import { cn } from '@/lib/utils';
import { touchTargetIconButtonClass } from '@/lib/touch-target';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { NotificationPreferencesModal } from './notification-preferences-modal';
import { NotificationInbox } from './notification-inbox';
import { useNotificationsInbox } from './use-notifications-inbox';
import type { InboxTransport } from './inbox-transport';

type NotificationsBellProps = { className?: string; enabled?: boolean; loginHref?: string };
const BELL_CLASS = cn(touchTargetIconButtonClass,
  'relative rounded-full border border-input bg-background transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none');
const CLOSE_CLASS = 'inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

export function NotificationsBell({ className, enabled = true, loginHref }: NotificationsBellProps) {
  const { user } = useAuth();
  const pathname = usePathname();
  if (!user || !enabled) return (
    <Link href={loginHref || loginWithNext(pathname)} className={cn(BELL_CLASS, className)} aria-label="Varsler">
      <Bell className="size-5" aria-hidden />
    </Link>
  );
  // A new account mounts a new private inbox rather than reusing the prior account's rows.
  return <NotificationsBellForUser key={user.id} userId={user.id} className={className} />;
}

export function NotificationsBellForUser({ userId, className, transport, onConfigure }: {
  userId: string; className?: string; transport?: InboxTransport; onConfigure?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const isMobile = useIsMobile();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const inbox = useNotificationsInbox({ userId, active: open, limit: 100, transport });
  const count = inbox.unreadCount;
  const label = count === 1 ? 'Varsler, 1 ulest' : count && count > 0 ? `Varsler, ${count} uleste` : 'Varsler';
  const bellContent = <>
    <Bell className="size-5" aria-hidden />
    {count != null && count > 0 && (
      <span aria-hidden className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-background bg-brand px-1 text-[10px] font-bold leading-none text-brand-foreground">
        {count > 99 ? '99+' : count}
      </span>
    )}
  </>;
  const settings = () => {
    setOpen(false);
    if (onConfigure) onConfigure();
    else setPrefsOpen(true);
  };
  const content = <NotificationInbox inbox={inbox} variant="popup" limit={100} onSettings={settings} onNavigate={() => setOpen(false)} />;

  return (
    <div className={cn('relative', className)} data-tour="varsler">
      {isMobile ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger ref={triggerRef} className={BELL_CLASS} aria-label={label}>{bellContent}</SheetTrigger>
          <SheetContent side="bottom" showCloseButton={false} finalFocus={prefsOpen ? false : true}
            className="z-[90] data-[side=bottom]:h-[min(88dvh,44rem)] max-h-[calc(100dvh_-_env(safe-area-inset-top)_-_0.75rem)] gap-0 overflow-hidden rounded-t-3xl border border-border bg-card p-0 pb-[env(safe-area-inset-bottom)] motion-reduce:transition-none">
            <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-border" aria-hidden />
            <div className="flex shrink-0 items-start justify-between gap-2 px-4 pb-1 pt-2">
              <div>
                <SheetTitle className="text-lg font-semibold tracking-tight">Varsler</SheetTitle>
                <SheetDescription>Oppdateringer og aktivitet på Folkets Meninger.</SheetDescription>
              </div>
              <SheetClose className={CLOSE_CLASS} aria-label="Lukk varsler"><X className="size-5" aria-hidden /></SheetClose>
            </div>
            {content}
          </SheetContent>
        </Sheet>
      ) : (
        <Popover.Root open={open} onOpenChange={setOpen} modal="trap-focus">
          <Popover.Trigger ref={triggerRef} className={BELL_CLASS} aria-label={label}>{bellContent}</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner sideOffset={8} align="end" collisionPadding={8} positionMethod="fixed" className="z-[90]">
              <Popover.Popup finalFocus={prefsOpen ? false : true}
                className="flex max-h-[min(42rem,var(--available-height))] w-[min(30rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-xl outline-none transition-[opacity,transform] duration-150 data-starting-style:-translate-y-1 data-starting-style:opacity-0 data-ending-style:-translate-y-1 data-ending-style:opacity-0 motion-reduce:transition-none">
                <div className="flex shrink-0 items-start justify-between gap-2 px-4 pb-1 pt-4">
                  <div>
                    <Popover.Title className="text-lg font-semibold tracking-tight">Varsler</Popover.Title>
                    <Popover.Description className="text-sm text-muted-foreground">Oppdateringer og aktivitet på Folkets Meninger.</Popover.Description>
                  </div>
                  <Popover.Close className={CLOSE_CLASS} aria-label="Lukk varsler"><X className="size-5" aria-hidden /></Popover.Close>
                </div>
                {content}
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
      {!onConfigure && (
        <NotificationPreferencesModal open={prefsOpen} onClose={() => {
          setPrefsOpen(false);
          window.requestAnimationFrame(() => triggerRef.current?.focus());
        }} />
      )}
    </div>
  );
}
