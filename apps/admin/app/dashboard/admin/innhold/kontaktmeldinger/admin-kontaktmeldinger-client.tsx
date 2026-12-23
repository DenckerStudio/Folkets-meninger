'use client';

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/dashboard/empty-state';
import { Select } from '@/components/ui/select';
import { formatWhen } from '@/components/appens-fremtid/format';
import {
  CONTACT_MESSAGE_STATUSES,
  contactMessageStatusLabel,
  type ContactMessageStatus,
} from '@/lib/admin/contact-messages/constants';
import { maskContactMessageEmail } from '@/lib/admin/contact-messages/mask-email';
import type {
  ContactMessageAdminRow,
  ContactMessageListResult,
} from '@/lib/admin/contact-messages/types';
import { contactMessageCategoryLabel } from '@/lib/contact/categories';
import { cn } from '@/lib/utils';

type StatusFilter = 'all' | ContactMessageStatus;

const PAGE_SIZE = 20;

function EmailCell({ email }: { email: string }) {
  const [revealed, setRevealed] = useState(false);
  const masked = useMemo(() => maskContactMessageEmail(email), [email]);
  return (
    <button
      type="button"
      onClick={() => setRevealed((value) => !value)}
      className="min-h-11 text-left text-sm text-foreground underline-offset-4 hover:underline"
      aria-expanded={revealed}
    >
      {revealed ? email : masked}
    </button>
  );
}

export default function AdminKontaktmeldingerClient() {
  const [items, setItems] = useState<ContactMessageAdminRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const selected = items.find((item) => item.id === selectedId) ?? null;

  const load = useCallback(() => {
    startTransition(async () => {
      setError('');
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const res = await fetch(`/api/admin/kontaktmeldinger?${params.toString()}`);
      const data = (await res.json().catch(() => ({}))) as ContactMessageListResult & {
        error?: string;
      };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke laste kontaktmeldinger.');
        return;
      }
      const nextItems = Array.isArray(data.items) ? data.items : [];
      setItems(nextItems);
      setTotal(typeof data.total === 'number' ? data.total : 0);
      setSelectedId((current) => {
        if (current && nextItems.some((item) => item.id === current)) {
          return current;
        }
        const nextId = nextItems[0]?.id ?? null;
        if (nextId) {
          const row = nextItems.find((item) => item.id === nextId);
          setNotesDraft(row?.admin_notes ?? '');
        } else {
          setNotesDraft('');
        }
        return nextId;
      });
    });
  }, [page, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const selectItem = (item: ContactMessageAdminRow) => {
    setSelectedId(item.id);
    setNotesDraft(item.admin_notes ?? '');
  };

  const patch = (id: string, body: { status?: ContactMessageStatus; admin_notes?: string | null }) => {
    startTransition(async () => {
      setError('');
      const res = await fetch('/api/admin/kontaktmeldinger', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...body }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke oppdatere meldingen.');
        return;
      }
      load();
    });
  };

  const mailtoHref = selected
    ? (() => {
        const subjectPart = selected.subject?.trim() || 'Svar på henvendelse';
        const params = new URLSearchParams({
          subject: subjectPart,
          body: `Hei ${selected.name},\n\n\n\n— Folkets Meninger`,
        });
        return `mailto:${selected.email}?${params.toString()}`;
      })()
    : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Mail className="h-5 w-5 text-brand" aria-hidden />
          Kontaktmeldinger
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Meldinger fra «Kontakt oss»-skjemaet i dashbordet. Nyeste vises først.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="flex min-h-11 flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:items-center sm:gap-2">
          Status
          <Select
            value={statusFilter}
            onChange={(event) => {
              setPage(1);
              setStatusFilter(event.target.value as StatusFilter);
            }}
            className="min-h-11 min-w-[10rem]"
            aria-label="Filtrer på status"
          >
            <option value="all">Alle</option>
            {CONTACT_MESSAGE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {contactMessageStatusLabel(status)}
              </option>
            ))}
          </Select>
        </label>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {items.length === 0 && !pending ? (
        <EmptyState
          compact
          title="Ingen kontaktmeldinger i denne listen"
          description="Når noen sender inn via Kontakt oss, dukker det opp her."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <ul className="space-y-2">
            {items.map((item) => {
              const active = item.id === selectedId;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => selectItem(item)}
                    className={cn(
                      'w-full rounded-xl border p-3 text-left transition-colors',
                      active
                        ? 'border-brand bg-brand/5'
                        : 'border-border bg-card hover:bg-muted/50',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-foreground">{item.name}</p>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs font-medium',
                          item.status === 'ny' && 'bg-brand/10 text-brand',
                          item.status === 'lest' && 'bg-muted text-muted-foreground',
                          item.status === 'besvart' &&
                            'bg-emerald-500/10 text-emerald-800 dark:text-emerald-200',
                          item.status === 'arkivert' && 'bg-muted text-muted-foreground',
                        )}
                      >
                        {contactMessageStatusLabel(item.status)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{formatWhen(item.created_at)}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-foreground">{item.message}</p>
                  </button>
                </li>
              );
            })}
          </ul>

          {selected ? (
            <article className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-foreground">{selected.name}</h3>
                <p className="text-sm text-muted-foreground">{formatWhen(selected.created_at)}</p>
              </div>
              <div className="mt-3 space-y-1 text-sm text-foreground">
                <p>
                  <span className="text-muted-foreground">E-post: </span>
                  <EmailCell email={selected.email} />
                </p>
                <p>
                  <span className="text-muted-foreground">Kategori: </span>
                  {contactMessageCategoryLabel(selected.category)}
                </p>
                {selected.subject ? (
                  <p>
                    <span className="text-muted-foreground">Emne: </span>
                    {selected.subject}
                  </p>
                ) : null}
                {selected.page_url ? (
                  <p>
                    <span className="text-muted-foreground">Side: </span>
                    {selected.page_url}
                  </p>
                ) : null}
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm text-foreground">{selected.message}</p>

              <div className="mt-4 space-y-3">
                <label className="block space-y-1 text-sm">
                  <span className="font-medium text-foreground">Status</span>
                  <Select
                    value={selected.status}
                    onChange={(event) =>
                      patch(selected.id, { status: event.target.value as ContactMessageStatus })
                    }
                    className="min-h-11 w-full"
                    disabled={pending}
                    aria-label="Meldingstatus"
                  >
                    {CONTACT_MESSAGE_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {contactMessageStatusLabel(status)}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="font-medium text-foreground">Admin-notater</span>
                  <textarea
                    rows={4}
                    maxLength={4000}
                    value={notesDraft}
                    onChange={(event) => setNotesDraft(event.target.value)}
                    className="min-h-[6rem] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    disabled={pending}
                    onClick={() =>
                      patch(selected.id, {
                        admin_notes: notesDraft.trim() ? notesDraft.trim() : null,
                      })
                    }
                  >
                    Lagre notater
                  </Button>
                  {mailtoHref ? (
                    <a
                      href={mailtoHref}
                      className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      Svar på e-post
                    </a>
                  ) : null}
                </div>
              </div>
            </article>
          ) : null}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={page <= 1 || pending}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            Forrige
          </Button>
          <span>
            Side {page} av {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={page >= totalPages || pending}
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
          >
            Neste
          </Button>
        </div>
      ) : null}
    </div>
  );
}