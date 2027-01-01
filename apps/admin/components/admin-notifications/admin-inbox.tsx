'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, Bell, Check, CheckCheck, CircleHelp, FileText, Inbox, Mail, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ADMIN_NOTIFICATION_TYPE_LABELS_NB } from '@/lib/admin/notifications/labels';
import { isSafeAdminNotificationRelativeUrl, resolveAdminNotificationUrlOrigin } from '@/lib/admin/notifications/sw-client';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import type { StoredAdminNotification } from '@/lib/admin/notifications/types';
import type { AdminInbox as InboxState } from './use-admin-inbox';

const icons = { approval: CheckCheck, blog: FileText, new_user: UserRound, ops_error: AlertCircle, newsletter: Mail };
const severityLabel = { info: 'Info', warning: 'Advarsel', error: 'Feil' };
const dateFormat = new Intl.DateTimeFormat('nb-NO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Oslo' });

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Ukjent tidspunkt' : dateFormat.format(date);
}

function safeHref(item: StoredAdminNotification) {
  return item.url && isSafeAdminNotificationRelativeUrl(item.url, typeof window === 'undefined' ? resolveAdminNotificationUrlOrigin() : window.location.origin) ? item.url : null;
}

export function AdminInbox({ inbox, compact = false, onNavigate }: {
  inbox: InboxState; compact?: boolean; onNavigate?: () => void;
}) {
  const router = useRouter();
  const { items, count, unreadOnly, setUnreadOnly, loading, listError, countError, actionError, busy, refresh, mutate } = inbox;
  return (
    <section aria-label="Felles varselinnboks" className={cn('flex min-h-0 min-w-0 flex-col', !compact && 'rounded-2xl border border-border bg-card')}>
      {!compact && <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-5 sm:px-6">
        <div><h2 className="text-lg font-semibold">Innboks</h2><p className="text-sm text-muted-foreground">Lesestatus deles med administratorteamet.</p></div>
      </div>}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div aria-label="Vis varsler" className="inline-flex rounded-xl bg-muted p-1">
          {([false, true] as const).map((unread) => <Button key={String(unread)} variant="ghost" aria-pressed={unreadOnly === unread}
            className={cn('min-h-11 rounded-lg px-3 motion-reduce:transition-none', unreadOnly === unread && 'bg-card shadow-sm text-foreground')}
            onClick={() => setUnreadOnly(unread)}>{unread ? 'Uleste' : 'Alle'}{unread && count !== null ? ' (' + count + ')' : ''}</Button>)}
        </div>
        <Button variant="ghost" aria-describedby={compact ? "admin-shared-read-status-popup" : "admin-shared-read-status-page"} className="min-h-11 whitespace-normal text-left" disabled={busy || loading || (countError || count === null ? !items.some((r) => !r.read_at) : count === 0)}
          onClick={() => void mutate()}><CheckCheck aria-hidden /> Marker alle som lest</Button>
      </div>
      <p id={compact ? "admin-shared-read-status-popup" : "admin-shared-read-status-page"} className="sr-only">Markerer varsler som lest for hele administratorteamet.</p>
      {countError && <p role="status" className="px-4 py-2 text-xs text-muted-foreground">Antall uleste kunne ikke oppdateres.</p>}
      {actionError && <p role="alert" className="px-4 py-2 text-sm text-destructive">Endringen ble ikke bekreftet. Prøv igjen.</p>}
      <div className={cn('min-h-0 min-w-0', compact && 'flex-1 overflow-y-auto overscroll-contain')}>
        {loading ? <div role="status" className="space-y-3 p-5"><span className="sr-only">Laster varsler</span>{[1, 2, 3].map((i) => <div key={i} aria-hidden className="h-16 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />)}</div>
        : listError ? <div role="alert" className="space-y-3 p-6 text-center"><CircleHelp className="mx-auto size-8 text-muted-foreground" aria-hidden /><p>Kunne ikke hente varsler.</p><Button variant="outline" className="min-h-11" onClick={refresh}>Prøv igjen</Button></div>
        : items.length === 0 ? <div className="space-y-2 px-4 py-10 text-center"><Inbox className="mx-auto size-9 text-muted-foreground" aria-hidden /><p className="font-medium">{unreadOnly ? 'Ingen uleste varsler' : 'Ingen varsler ennå'}</p><p className="text-sm text-muted-foreground">{unreadOnly ? 'Du er oppdatert.' : 'Nye hendelser fra administrasjonen vises her.'}</p></div>
        : <ul aria-label="Varsler" className="divide-y divide-border">
          {items.map((item) => {
            const Icon = icons[item.type] ?? Bell;
            const href = safeHref(item);
            return <li key={item.id} className={cn('flex min-w-0 gap-3 px-4 py-4 sm:px-5', !item.read_at && 'bg-brand/5')}>
              <span aria-hidden className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground', item.severity === 'error' && 'bg-destructive/10 text-destructive', item.severity === 'warning' && 'bg-amber-500/10 text-amber-700 dark:text-amber-300')}><Icon className="size-5" /></span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  <span className="font-medium">{ADMIN_NOTIFICATION_TYPE_LABELS_NB[item.type] ?? 'Admin-varsel'}</span>
                  <span className="rounded-full border border-border px-2 py-0.5 font-medium">{severityLabel[item.severity] ?? 'Ukjent'}</span>
                  <span className="inline-flex items-center gap-1">{!item.read_at && <span aria-hidden className="size-2 rounded-full bg-brand" />}{item.read_at ? 'Lest' : 'Ulest'}</span>
                </div>
                <p className="break-words font-semibold leading-snug">{item.title}</p>
                <p className={cn('whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground', compact && 'line-clamp-3')}>{item.body}</p>
                <time dateTime={item.created_at} className="block text-xs text-muted-foreground">{formatDate(item.created_at)}</time>
                <div className="flex flex-wrap gap-x-1">
                  {href && <Button variant="ghost" className="min-h-11 px-2 text-brand" disabled={busy} onClick={() => void (async () => {
                    if (!item.read_at) await mutate(item.id);
                    onNavigate?.();
                    router.push(href);
                  })()}>Åpne <ArrowRight aria-hidden /></Button>}
                  {!item.read_at && <Button variant="ghost" className="min-h-11 px-2" disabled={busy} aria-label={'Marker lest: ' + item.title} onClick={() => void mutate(item.id)}><Check aria-hidden /> Marker lest</Button>}
                </div>
              </div>
            </li>;
          })}
        </ul>}
      </div>
      {compact && <Link href={adminHubRoutes.varsler} onClick={onNavigate} prefetch={false} className="flex min-h-12 shrink-0 items-center justify-center gap-2 border-t border-border px-4 font-medium text-brand hover:bg-muted focus-visible:outline-ring">Alle varsler og innstillinger <ArrowRight className="size-4" aria-hidden /></Link>}
      {!compact && !loading && !listError && items.length >= 50 && <p className="border-t border-border p-4 text-sm text-muted-foreground">Viser de nyeste {items.length} varslene.</p>}
    </section>
  );
}
