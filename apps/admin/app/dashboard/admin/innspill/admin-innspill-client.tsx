'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { Inbox, Lightbulb, ShieldAlert } from 'lucide-react';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/dashboard/empty-state';
import { Select } from '@/components/ui/select';
import { formatWhen } from '@/components/appens-fremtid/format';
import {
  SITE_FEEDBACK_CATEGORIES,
  SITE_FEEDBACK_STATUSES,
  siteFeedbackCategoryLabel,
  siteFeedbackStatusLabel,
  type SiteFeedbackCategory,
  type SiteFeedbackStatus,
} from '@/lib/admin/site-feedback/constants';
import { maskSiteFeedbackEmail } from '@/lib/admin/site-feedback/mask-email';
import {
  isPersonvernResponseOverdue,
  personvernResponseDeadlineLabel,
} from '@/lib/admin/site-feedback/personvern-deadline';
import {
  formatSuggestedCategory,
  siteFeedbackHasSuggestion,
} from '@/lib/admin/site-feedback/suggestion-display';
import type { SiteFeedbackAdminRow, SiteFeedbackListResult } from '@/lib/admin/site-feedback/types';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

type StatusFilter = 'all' | SiteFeedbackStatus;
type CategoryFilter = 'all' | SiteFeedbackCategory;

const PAGE_SIZE = 20;

function EmailCell({ email }: { email: string }) {
  const [revealed, setRevealed] = useState(false);
  const masked = useMemo(() => maskSiteFeedbackEmail(email), [email]);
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

export default function AdminInnspillClient() {
  const [items, setItems] = useState<SiteFeedbackAdminRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const load = useCallback(() => {
    startTransition(async () => {
      setError('');
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);

      const res = await fetch(`/api/admin/innspill?${params.toString()}`);
      const data = (await res.json().catch(() => ({}))) as SiteFeedbackListResult & { error?: string };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke laste innspill.');
        return;
      }
      setItems(Array.isArray(data.items) ? data.items : []);
      setTotal(typeof data.total === 'number' ? data.total : 0);
    });
  }, [page, statusFilter, categoryFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const patchStatus = (id: string, status: SiteFeedbackStatus) => {
    startTransition(async () => {
      setError('');
      const res = await fetch('/api/admin/innspill', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke oppdatere innspillet.');
        return;
      }
      load();
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Inbox className="h-5 w-5 text-brand" aria-hidden />
          Innspill
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Meldinger fra kontaktskjemaet på nettsiden. Nyeste vises først.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="flex min-h-11 flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:items-center sm:gap-2">
          Status
          <Select
            className="min-h-11 w-full sm:w-40"
            value={statusFilter}
            onChange={(event) => {
              setPage(1);
              setStatusFilter(event.target.value as StatusFilter);
            }}
            aria-label="Filtrer på status"
          >
            <option value="all">Alle</option>
            {SITE_FEEDBACK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {siteFeedbackStatusLabel(status)}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex min-h-11 flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:items-center sm:gap-2">
          Kategori
          <Select
            className="min-h-11 w-full sm:w-44"
            value={categoryFilter}
            onChange={(event) => {
              setPage(1);
              setCategoryFilter(event.target.value as CategoryFilter);
            }}
            aria-label="Filtrer på kategori"
          >
            <option value="all">Alle</option>
            {SITE_FEEDBACK_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {siteFeedbackCategoryLabel(category)}
              </option>
            ))}
          </Select>
        </label>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {items.length === 0 && !pending ? (
        <EmptyState
          compact
          title="Ingen innspill i denne listen"
          description="Når noen sender inn via kontaktskjemaet, dukker det opp her."
        />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const isPersonvern = item.category === 'personvern';
            const answered = item.status === 'besvart';
            const personvernOverdue =
              isPersonvern && isPersonvernResponseOverdue(item.created_at, new Date(), answered);
            const personvernDeadline = isPersonvern
              ? personvernResponseDeadlineLabel(item.created_at)
              : null;

            return (
            <li
              key={item.id}
              id={`innspill-${item.id}`}
              className={cn(
                'rounded-xl border bg-card p-4 shadow-sm',
                isPersonvern
                  ? personvernOverdue
                    ? 'border-destructive/50 ring-1 ring-destructive/20'
                    : 'border-amber-500/50 ring-1 ring-amber-500/15'
                  : 'border-border',
              )}
            >
              {isPersonvern ? (
                <div
                  className={cn(
                    'mb-3 flex gap-3 rounded-lg px-3 py-2 text-sm',
                    personvernOverdue
                      ? 'bg-destructive/10 text-destructive'
                      : 'bg-amber-500/10 text-amber-950 dark:text-amber-100',
                  )}
                >
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <div>
                    <p className="font-medium">
                      Personvern — innsyn, retting eller sletting
                    </p>
                    <p className="mt-0.5 text-pretty">
                      {personvernDeadline ? (
                        <>
                          Svarfrist: {personvernDeadline}
                          {personvernOverdue ? ' (fristen er utløpt)' : ' (innen én måned etter mottak)'}
                        </>
                      ) : (
                        'Svar innen én måned etter mottak.'
                      )}
                    </p>
                  </div>
                </div>
              ) : null}
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm text-muted-foreground">{formatWhen(item.created_at)}</p>
                <span
                  className={cn(
                    'rounded-full px-2.5 py-1 text-xs font-medium',
                    item.status === 'ny' && 'bg-brand/10 text-brand',
                    item.status === 'lest' && 'bg-muted text-muted-foreground',
                    item.status === 'besvart' && 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-200',
                  )}
                >
                  {siteFeedbackStatusLabel(item.status)}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground">
                <span>
                  <span className="text-muted-foreground">Kategori: </span>
                  {siteFeedbackCategoryLabel(item.category)}
                </span>
                {item.name ? (
                  <span>
                    <span className="text-muted-foreground">Navn: </span>
                    {item.name}
                  </span>
                ) : null}
                <span className="flex items-center gap-1">
                  <span className="text-muted-foreground">E-post: </span>
                  <EmailCell email={item.email} />
                </span>
              </div>
              {item.page_path ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  Side: <span className="text-foreground">{item.page_path}</span>
                </p>
              ) : null}
              <p className="mt-3 whitespace-pre-wrap text-sm text-foreground">{item.message}</p>

              {siteFeedbackHasSuggestion(item) ? (
                <div className="mt-4 space-y-2 rounded-lg border border-dashed border-border bg-muted/40 p-3 text-sm text-foreground">
                  <p className="flex items-center gap-2 font-medium text-foreground">
                    <Lightbulb className="h-4 w-4 text-brand" aria-hidden />
                    Forslag
                  </p>
                  {item.suggested_category ? (
                    <p>
                      <span className="text-muted-foreground">Foreslått kategori: </span>
                      {formatSuggestedCategory(item.suggested_category)}
                    </p>
                  ) : null}
                  {item.suggested_duplicate_of ? (
                    <p>
                      <span className="text-muted-foreground">Mulig duplikat: </span>
                      <Link
                        href={`${routes.adminInnspill}#innspill-${item.suggested_duplicate_of}`}
                        className="min-h-11 underline-offset-4 hover:underline"
                      >
                        Vis innspill
                      </Link>
                    </p>
                  ) : null}
                  {item.suggested_spam !== null ? (
                    <p>
                      <span className="text-muted-foreground">Spam: </span>
                      {item.suggested_spam ? 'Ja' : 'Nei'}
                    </p>
                  ) : null}
                  {item.suggested_privacy_flag !== null ? (
                    <p>
                      <span className="text-muted-foreground">Personvern: </span>
                      {item.suggested_privacy_flag ? 'Ja' : 'Nei'}
                    </p>
                  ) : null}
                  {item.suggested_at ? (
                    <p className="text-muted-foreground">
                      Mottatt {formatWhen(item.suggested_at)}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-2">
                {item.status !== 'lest' && item.status !== 'besvart' ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    disabled={pending}
                    onClick={() => patchStatus(item.id, 'lest')}
                  >
                    Merk som lest
                  </Button>
                ) : null}
                {item.status !== 'besvart' ? (
                  <Button
                    type="button"
                    className="min-h-11"
                    disabled={pending}
                    onClick={() => patchStatus(item.id, 'besvart')}
                  >
                    Merk som besvart
                  </Button>
                ) : null}
              </div>
            </li>
            );
          })}
        </ul>
      )}

      {total > PAGE_SIZE ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Side {page} av {totalPages} ({total} totalt)
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={pending || page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              Forrige
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={pending || page >= totalPages}
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
            >
              Neste
            </Button>
          </div>
        </div>
      ) : null}

      <AdminBackLink />
    </div>
  );
}