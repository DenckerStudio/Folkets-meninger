'use client';

import { useMemo, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Archive, ArchiveRestore, ArrowRight, Bell, BookOpen, CalendarClock, Check, CheckCheck, Landmark, MessageSquare, RefreshCw, Settings2, Vote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/dashboard/empty-state';
import { cn } from '@/lib/utils';
import { formatDateTime } from '@/lib/format/date';
import { filterInbox, groupInbox, type InboxFilter, type InboxItem, type InboxTab } from './map-notification';
import { NOTIFICATION_INBOX_PATH } from './inbox-transport';
import type { useNotificationsInbox } from './use-notifications-inbox';

const tabs: { id: InboxTab; label: string }[] = [
  { id: 'all', label: 'Alle' }, { id: 'unread', label: 'Uleste' }, { id: 'archived', label: 'Skjult' },
];
const iconFor = {
  case: Landmark, topic: BookOpen, reply: MessageSquare, hearing: CalendarClock, vote: Vote, general: Bell,
} as const;

type State = ReturnType<typeof useNotificationsInbox>;
type Props = {
  inbox: State;
  variant: 'popup' | 'page';
  limit: number;
  onSettings: () => void;
  onNavigate?: () => void;
};

function Row({ item, inbox, compact, onNavigate }: {
  item: InboxItem; inbox: State; compact: boolean; onNavigate?: () => void;
}) {
  const Icon = iconFor[item.kind];
  const router = useRouter();
  const timestamp = formatDateTime(item.createdAt, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' });
  const onOpen = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !item.href) return;
    event.preventDefault();
    const href = item.href;
    void (async () => {
      if (item.unread) await inbox.markRead(item);
      // A link remains usable even when marking the notification read failed.
      onNavigate?.();
      router.push(href);
    })();
  };

  return (
    <li data-testid="notification-row" className={cn(
      'relative flex min-w-0 items-start gap-3 border-b border-border/60 px-3 py-4 transition-colors motion-reduce:transition-none last:border-b-0 sm:px-4',
      item.unread && !item.archived ? 'bg-brand/[0.045]' : 'bg-card',
    )}>
      <span className={cn('mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl', item.unread && !item.archived
        ? 'bg-brand/10 text-brand' : 'bg-muted text-muted-foreground')} aria-hidden>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span>{item.categoryLabel}</span>
          {timestamp && <time dateTime={item.createdAt}>{timestamp}</time>}
          {item.unread && !item.archived && (
            <span className="inline-flex items-center gap-1 font-semibold text-brand">
              <span aria-hidden className="size-1.5 rounded-full bg-brand" />Ulest
            </span>
          )}
        </div>
        <h3 className={cn('break-words text-sm leading-snug text-foreground sm:text-base', item.unread ? 'font-semibold' : 'font-medium')}>
          {item.href ? (
            <Link href={item.href} prefetch={false} onClick={onOpen}
              className="group inline-flex items-start gap-1.5 rounded-sm hover:text-brand focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              <span>{item.title}</span>
              <ArrowRight aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
            </Link>
          ) : item.title}
        </h3>
        {item.body && <p className={cn('break-words whitespace-pre-line text-sm leading-relaxed text-muted-foreground', compact && 'line-clamp-3')}>{item.body}</p>}
        <div className="flex flex-wrap items-center gap-1">
          {item.unread && (
            <Button type="button" variant="ghost" size="sm" className="min-h-11 gap-1 px-2 text-xs text-muted-foreground"
              disabled={inbox.busy} aria-label={`Merk som lest: ${item.title}`} onClick={() => void inbox.markRead(item)}>
              <Check aria-hidden />Merk lest
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" className="min-h-11 gap-1 px-2 text-xs text-muted-foreground"
            disabled={inbox.busy} aria-label={`${item.archived ? 'Vis i innboks på denne enheten' : 'Skjul på denne enheten'}: ${item.title}`}
            title={item.unread && !item.archived ? 'Skjul på denne enheten og merk som lest' : undefined}
            onClick={() => void inbox.archive(item, !item.archived)}>
            {item.archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
            {item.archived ? 'Vis i innboks' : 'Skjul på denne enheten'}
          </Button>
        </div>
      </div>
    </li>
  );
}

export function NotificationInbox({ inbox, variant, limit, onSettings, onNavigate }: Props) {
  const [tab, setTab] = useState<InboxTab>('all');
  const [filter, setFilter] = useState<InboxFilter>('all');
  const compact = variant === 'popup';
  const groups = useMemo(() => groupInbox(filterInbox(inbox.items, tab, filter)), [inbox.items, tab, filter]);
  const anyUnread = (inbox.unreadCount ?? 0) > 0 || inbox.items.some((item) => item.unread);
  const hasData = inbox.items.length > 0;
  const emptyTitle = tab === 'archived' ? 'Ingen skjulte varsler' : tab === 'unread' ? 'Ingen uleste i dette utvalget'
    : filter !== 'all' ? 'Ingen varsler i dette utvalget' : 'Ingen varsler ennå';
  const emptyDescription = tab === 'archived' ? 'Varsler du skjuler på denne enheten, kan vises igjen herfra.'
    : filter !== 'all' ? 'Velg en annen kategori for å se flere varsler.'
    : tab === 'unread' ? 'Du kan fortsatt lese tidligere varsler under Alle.' : 'Nye varsler vises her når de kommer.';

  return (
    <div data-notification-inbox className={cn('flex min-h-0 min-w-0 flex-col bg-card', compact && 'flex-1 overflow-hidden')}>
      <div className="shrink-0 space-y-3 border-b border-border px-3 pb-3 pt-2 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-muted-foreground" aria-live="polite">
            {inbox.unreadCount === null ? 'Varselinnboks' : inbox.unreadCount === 1 ? '1 ulest varsel' : `${inbox.unreadCount} uleste varsler`}
          </p>
          <div className="flex flex-wrap gap-1">
            <Button type="button" size="sm" variant="ghost" className="min-h-11 px-2 text-xs" onClick={onSettings}>
              <Settings2 aria-hidden />Innstillinger
            </Button>
            <Button type="button" size="sm" variant="outline" className="min-h-11 px-2 text-xs"
              disabled={!anyUnread || inbox.busy || inbox.loading} onClick={() => void inbox.markAll()}>
              <CheckCheck aria-hidden />Merk alle som lest
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Vis varsler" className="flex max-w-full gap-1 rounded-xl bg-muted p-1">
            {tabs.map((entry) => (
              <button type="button" key={entry.id} aria-pressed={tab === entry.id} onClick={() => setTab(entry.id)}
                className={cn('min-h-10 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none',
                  tab === entry.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                {entry.label}
              </button>
            ))}
          </div>
          <label className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-none">
            <span className="sr-only">Filtrer varselkategori</span>
            <select value={filter} onChange={(e) => setFilter(e.target.value as InboxFilter)}
              className="min-h-11 max-w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <option value="all">Alle kategorier</option>
              <option value="categories">Hjertesaker</option>
              <option value="labels">Emner</option>
              <option value="other">Annet</option>
            </select>
          </label>
        </div>
        {tab === 'archived' && <p className="text-xs text-muted-foreground">Skjulte varsler lagres bare i denne nettleseren. Du kan vise dem igjen herfra.</p>}
      </div>
      <div aria-busy={inbox.loading || inbox.busy} className={cn('min-h-0 min-w-0', compact && 'flex-1 overflow-y-auto overscroll-contain')}>
        {inbox.actionError && <p role="alert" className="m-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{inbox.actionError}</p>}
        {inbox.loadError && (
          <div className="m-3">
            <EmptyState compact tone="error" title="Kunne ikke laste varsler" description={inbox.loadError}
              action={<Button type="button" variant="outline" className="min-h-11" onClick={() => void inbox.reload()} disabled={inbox.busy}><RefreshCw aria-hidden />Prøv igjen</Button>} />
          </div>
        )}
        {inbox.loading && !hasData && !inbox.loadError ? (
          <div role="status" className="space-y-4 p-4">
            <span className="text-sm text-muted-foreground">Laster varsler…</span>
            {[1, 2, 3].map((n) => (
              <div key={n} aria-hidden className="flex animate-pulse gap-3 motion-reduce:animate-none">
                <span className="size-10 shrink-0 rounded-xl bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/3 rounded bg-muted" />
                  <div className="h-4 w-4/5 rounded bg-muted" />
                  <div className="h-3 w-full rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : groups.length > 0 ? (
          groups.map((group) => (
            <section key={group.key} aria-label={group.label}>
              <h4 className="sticky top-0 z-[1] border-y border-border/50 bg-muted px-3 py-2 text-xs font-semibold tracking-wide text-muted-foreground sm:px-4">{group.label}</h4>
              <ul className="m-0 list-none p-0">
                {group.items.map((item) => <Row key={item.id} item={item} inbox={inbox} compact={compact} onNavigate={onNavigate} />)}
              </ul>
            </section>
          ))
        ) : !inbox.loadError && !inbox.loading ? (
          <div className="p-3 sm:p-4">
            <EmptyState compact title={emptyTitle} description={emptyDescription}
              icon={<Bell className="size-8 text-muted-foreground" aria-hidden />} />
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-t border-border px-3 py-2 text-xs text-muted-foreground sm:px-4">
        <span>Viser inntil {limit} nyeste varsler.</span>
        {tab !== 'archived' && <span className="w-full">Skjuling er lokal. Et ulest varsel merkes også som lest når du skjuler det.</span>}
        {compact && (
          <Link href={NOTIFICATION_INBOX_PATH} prefetch={false} onClick={onNavigate}
            className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 font-semibold text-brand hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            Åpne alle varsler <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}
