'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Inbox, Lightbulb, Mail, ShieldAlert } from 'lucide-react';
import { formatWhen } from '@/components/appens-fremtid/format';
import { EmptyState } from '@/components/dashboard/empty-state';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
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
import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import {
  HENVENDELSE_WORKFLOW_FILTERS,
  henvendelseWorkflowLabel,
  workflowFromContactMessageStatus,
  workflowFromSiteFeedbackStatus,
  type HenvendelseTab,
  type HenvendelseWorkflowFilter,
} from '@/lib/admin/henvendelser/workflow-status';
import { adminSafeDisplayUrl } from '@/lib/admin/safe-display-url';
import {
  SITE_FEEDBACK_CATEGORIES,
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
import { contactMessageCategoryLabel } from '@/lib/contact/categories';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

type CategoryFilter = 'all' | SiteFeedbackCategory;

function EmailReveal({
  email,
  mask,
}: {
  email: string;
  mask: (value: string) => string;
}) {
  const [revealed, setRevealed] = useState(false);
  const masked = useMemo(() => mask(email), [email, mask]);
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

const TAB_DEFS: { id: HenvendelseTab; label: string; icon: typeof Inbox }[] = [
  { id: 'innspill', label: 'Innspill', icon: Inbox },
  { id: 'kontakt', label: 'Kontakt', icon: Mail },
];

function parseInnspillHashId(hash: string): string | null {
  const match = /^#?innspill-(.+)$/.exec(hash.trim());
  return match?.[1] ?? null;
}

export type AdminHenvendelserClientProps = {
  initialTab?: HenvendelseTab;
  initialWorkflow?: HenvendelseWorkflowFilter;
  apiInnspillBase?: string;
  apiKontaktBase?: string;
  apiInnspillDraftsBase?: string;
};

export function AdminHenvendelserClient({
  initialTab = 'innspill',
  initialWorkflow = 'all',
  apiInnspillBase = '/api/admin/innspill',
  apiKontaktBase = '/api/admin/kontaktmeldinger',
  apiInnspillDraftsBase = '/api/admin/innspill/drafts',
}: AdminHenvendelserClientProps) {
  const [tab, setTab] = useState<HenvendelseTab>(initialTab);
  const [workflow, setWorkflow] = useState<HenvendelseWorkflowFilter>(initialWorkflow);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [draftMessage, setDraftMessage] = useState('');
  const [pending, startTransition] = useTransition();

  const [innspillItems, setInnspillItems] = useState<SiteFeedbackAdminRow[]>([]);
  const [innspillTotal, setInnspillTotal] = useState(0);
  const [innspillSelected, setInnspillSelected] = useState<string | null>(null);
  const [innspillPinned, setInnspillPinned] = useState<SiteFeedbackAdminRow | null>(null);
  const innspillPinnedRef = useRef<SiteFeedbackAdminRow | null>(null);
  const innspillSelectionLockRef = useRef<string | null>(null);
  const innspillLoadGenerationRef = useRef(0);
  useEffect(() => {
    innspillPinnedRef.current = innspillPinned;
  }, [innspillPinned]);

  const [kontaktItems, setKontaktItems] = useState<ContactMessageAdminRow[]>([]);
  const [kontaktTotal, setKontaktTotal] = useState(0);
  const [kontaktSelected, setKontaktSelected] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  const total = tab === 'innspill' ? innspillTotal : kontaktTotal;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const selectedInnspill =
    innspillItems.find((item) => item.id === innspillSelected) ??
    (innspillPinned?.id === innspillSelected ? innspillPinned : null);
  const selectedKontakt = kontaktItems.find((item) => item.id === kontaktSelected) ?? null;

  const focusInnspillById = useCallback(
    async (id: string) => {
      innspillSelectionLockRef.current = id;
      setTab('innspill');
      setWorkflow('all');
      setCategoryFilter('all');
      setPage(1);
      setInnspillSelected(id);
      setError('');
      const res = await fetch(`${apiInnspillBase}?id=${encodeURIComponent(id)}`);
      const data = (await res.json().catch(() => ({}))) as {
        item?: SiteFeedbackAdminRow;
        error?: string;
      };
      if (!res.ok || !data.item) {
        innspillSelectionLockRef.current = null;
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke åpne innspillet.');
        return;
      }
      setInnspillPinned(data.item);
      if (typeof window !== 'undefined') {
        const nextHash = `innspill-${id}`;
        if (window.location.hash !== `#${nextHash}`) {
          window.history.replaceState(null, '', `#${nextHash}`);
        }
      }
    },
    [apiInnspillBase],
  );

  const loadInnspill = useCallback(() => {
    const generation = ++innspillLoadGenerationRef.current;
    startTransition(async () => {
      setError('');
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
        workflow,
      });
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      const res = await fetch(`${apiInnspillBase}?${params.toString()}`);
      const data = (await res.json().catch(() => ({}))) as SiteFeedbackListResult & { error?: string };
      if (generation !== innspillLoadGenerationRef.current) return;
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke laste innspill.');
        return;
      }
      const items = Array.isArray(data.items) ? data.items : [];
      setInnspillItems(items);
      setInnspillTotal(typeof data.total === 'number' ? data.total : 0);
      setInnspillSelected((current) => {
        const lock = innspillSelectionLockRef.current;
        if (lock) return lock;
        const pinned = innspillPinnedRef.current;
        if (current && (items.some((item) => item.id === current) || pinned?.id === current)) {
          return current;
        }
        return items[0]?.id ?? null;
      });
    });
  }, [apiInnspillBase, categoryFilter, page, workflow]);

  const loadKontakt = useCallback(() => {
    startTransition(async () => {
      setError('');
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
        workflow,
      });
      const res = await fetch(`${apiKontaktBase}?${params.toString()}`);
      const data = (await res.json().catch(() => ({}))) as ContactMessageListResult & {
        error?: string;
      };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke laste kontaktmeldinger.');
        return;
      }
      const items = Array.isArray(data.items) ? data.items : [];
      setKontaktItems(items);
      setKontaktTotal(typeof data.total === 'number' ? data.total : 0);
      setKontaktSelected((current) => {
        if (current && items.some((item) => item.id === current)) return current;
        const next = items[0]?.id ?? null;
        if (next) {
          const row = items.find((item) => item.id === next);
          setNotesDraft(row?.admin_notes ?? '');
        } else {
          setNotesDraft('');
        }
        return next;
      });
    });
  }, [apiKontaktBase, page, workflow]);

  useEffect(() => {
    if (tab === 'innspill') loadInnspill();
    else loadKontakt();
  }, [tab, loadInnspill, loadKontakt]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const openFromHash = () => {
      const id = parseInnspillHashId(window.location.hash);
      if (id) {
        void focusInnspillById(id);
      }
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, [focusInnspillById]);

  const patchInnspill = (id: string, status: SiteFeedbackStatus) => {
    startTransition(async () => {
      setError('');
      setDraftMessage('');
      const res = await fetch(apiInnspillBase, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        item?: SiteFeedbackAdminRow;
      };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke oppdatere innspillet.');
        return;
      }
      if (data.item) {
        setInnspillItems((prev) => prev.map((row) => (row.id === id ? data.item! : row)));
        setInnspillPinned((prev) => (prev?.id === id ? data.item! : prev));
      }
      loadInnspill();
    });
  };

  const patchKontakt = (
    id: string,
    body: { status?: ContactMessageStatus; admin_notes?: string | null },
  ) => {
    startTransition(async () => {
      setError('');
      const res = await fetch(apiKontaktBase, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...body }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke oppdatere meldingen.');
        return;
      }
      loadKontakt();
    });
  };

  const createDraft = (row: SiteFeedbackAdminRow, kind: 'blog' | 'poll') => {
    startTransition(async () => {
      setError('');
      setDraftMessage('');
      const res = await fetch(apiInnspillDraftsBase, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, kind }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        godkjenningUrl?: string;
      };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke opprette utkast.');
        return;
      }
      setDraftMessage(
        kind === 'blog'
          ? 'Bloggutkast lagt i utkastkøen. Ingenting er publisert.'
          : 'Avstemningsutkast lagt i utkastkøen. Ingenting er publisert.',
      );
      if (typeof data.godkjenningUrl === 'string') {
        setDraftMessage((prev) => `${prev} Gå til utkastkø for å gjennomgå.`);
      }
    });
  };

  const mailtoHref = selectedKontakt
    ? (() => {
        const subjectPart = selectedKontakt.subject?.trim() || 'Svar på henvendelse';
        const params = new URLSearchParams({
          subject: subjectPart,
          body: `Hei ${selectedKontakt.name},\n\n\n\n— Folkets Meninger`,
        });
        return `mailto:${selectedKontakt.email}?${params.toString()}`;
      })()
    : undefined;

  const listItems = tab === 'innspill' ? innspillItems : kontaktItems;

  return (
    <div className="space-y-6" data-testid="admin-henvendelser">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Henvendelser</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Innspill fra nettsiden og kontaktmeldinger fra dashbordet — én innboks med felles status.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Type henvendelse"
        className="flex flex-wrap gap-2 border-b border-border pb-2"
      >
        {TAB_DEFS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`henvendelser-tab-${id}`}
              className={cn(
                'inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors',
                active
                  ? 'bg-brand/10 text-brand'
                  : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
              )}
              onClick={() => {
                setTab(id);
                setPage(1);
                setError('');
                setDraftMessage('');
              }}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="flex min-h-11 flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:items-center sm:gap-2">
          Status
          <Select
            className="min-h-11 w-full sm:w-44"
            value={workflow}
            data-testid="henvendelser-workflow-filter"
            onChange={(event) => {
              setPage(1);
              setWorkflow(event.target.value as HenvendelseWorkflowFilter);
            }}
            aria-label="Filtrer på arbeidsstatus"
          >
            {HENVENDELSE_WORKFLOW_FILTERS.map((value) => (
              <option key={value} value={value}>
                {value === 'all' ? 'Alle' : henvendelseWorkflowLabel(value)}
              </option>
            ))}
          </Select>
        </label>
        {tab === 'innspill' ? (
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
        ) : null}
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {draftMessage ? (
        <p className="text-sm text-foreground" role="status">
          {draftMessage}{' '}
          <Link href={godkjenningHref('alle')} className="font-medium text-brand hover:underline">
            Åpne utkastkø
          </Link>
        </p>
      ) : null}

      {listItems.length === 0 && !pending ? (
        <EmptyState
          compact
          title={tab === 'innspill' ? 'Ingen innspill i denne listen' : 'Ingen kontaktmeldinger i denne listen'}
          description="Prøv et annet filter eller vent på nye henvendelser."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <ul className="space-y-2">
            {tab === 'innspill'
              ? innspillItems.map((item) => {
                  const active = item.id === innspillSelected;
                  const workflowLabel = henvendelseWorkflowLabel(
                    workflowFromSiteFeedbackStatus(item.status),
                  );
                  return (
                    <li key={item.id} id={`innspill-${item.id}`}>
                      <button
                        type="button"
                        data-testid={`henvendelser-innspill-row-${item.id}`}
                        onClick={() => {
                          innspillSelectionLockRef.current = null;
                          setInnspillPinned((prev) => (prev?.id === item.id ? prev : null));
                          setInnspillSelected(item.id);
                        }}
                        className={cn(
                          'w-full rounded-xl border p-3 text-left transition-colors',
                          active
                            ? 'border-brand bg-brand/5'
                            : 'border-border bg-card hover:bg-muted/50',
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-medium text-foreground">
                            {item.name?.trim() || siteFeedbackCategoryLabel(item.category)}
                          </p>
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                            {workflowLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{formatWhen(item.created_at)}</p>
                        <p className="mt-1 line-clamp-2 text-sm text-foreground">{item.message}</p>
                      </button>
                    </li>
                  );
                })
              : kontaktItems.map((item) => {
                  const active = item.id === kontaktSelected;
                  const workflowLabel = henvendelseWorkflowLabel(
                    workflowFromContactMessageStatus(item.status),
                  );
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        data-testid={`henvendelser-kontakt-row-${item.id}`}
                        onClick={() => {
                          setKontaktSelected(item.id);
                          setNotesDraft(item.admin_notes ?? '');
                        }}
                        className={cn(
                          'w-full rounded-xl border p-3 text-left transition-colors',
                          active
                            ? 'border-brand bg-brand/5'
                            : 'border-border bg-card hover:bg-muted/50',
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-medium text-foreground">{item.name}</p>
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                            {workflowLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{formatWhen(item.created_at)}</p>
                        <p className="mt-1 line-clamp-2 text-sm text-foreground">{item.message}</p>
                      </button>
                    </li>
                  );
                })}
          </ul>

          {tab === 'innspill' && selectedInnspill ? (
            <InnspillDetail
              item={selectedInnspill}
              pending={pending}
              onPatch={patchInnspill}
              onCreateDraft={createDraft}
              onOpenInnspillById={focusInnspillById}
            />
          ) : null}
          {tab === 'kontakt' && selectedKontakt ? (
            <KontaktDetail
              item={selectedKontakt}
              pending={pending}
              notesDraft={notesDraft}
              onNotesChange={setNotesDraft}
              onPatch={patchKontakt}
              mailtoHref={mailtoHref}
            />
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

function InnspillDetail({
  item,
  pending,
  onPatch,
  onCreateDraft,
  onOpenInnspillById,
}: {
  item: SiteFeedbackAdminRow;
  pending: boolean;
  onPatch: (id: string, status: SiteFeedbackStatus) => void;
  onCreateDraft: (row: SiteFeedbackAdminRow, kind: 'blog' | 'poll') => void;
  onOpenInnspillById: (id: string) => void | Promise<void>;
}) {
  const isPersonvern = item.category === 'personvern';
  const answered = item.status === 'besvart';
  const personvernOverdue =
    isPersonvern && isPersonvernResponseOverdue(item.created_at, new Date(), answered);
  const personvernDeadline = isPersonvern ? personvernResponseDeadlineLabel(item.created_at) : null;

  return (
    <article
      className="rounded-xl border border-border bg-card p-4 shadow-sm"
      data-testid="henvendelser-innspill-detail"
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
            <p className="font-medium">Personvern — innsyn, retting eller sletting</p>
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
        <span className="text-xs text-muted-foreground">{siteFeedbackStatusLabel(item.status)}</span>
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
          <EmailReveal email={item.email} mask={maskSiteFeedbackEmail} />
        </span>
      </div>
      {item.page_path ? (
        <p className="mt-1 text-sm text-muted-foreground">
          Side: <span className="text-foreground">{item.page_path}</span>
        </p>
      ) : null}
      <p className="mt-3 whitespace-pre-wrap text-sm text-foreground">{item.message}</p>

      {siteFeedbackHasSuggestion(item) ? (
        <div className="mt-4 space-y-2 rounded-lg border border-dashed border-border bg-muted/40 p-3 text-sm">
          <p className="flex items-center gap-2 font-medium text-foreground">
            <Lightbulb className="h-4 w-4 text-brand" aria-hidden />
            Forslag
          </p>
          {item.suggested_duplicate_of ? (
            <p>
              <span className="text-muted-foreground">Mulig duplikat: </span>
              <button
                type="button"
                className="min-h-11 text-brand underline-offset-4 hover:underline"
                onClick={() => void onOpenInnspillById(item.suggested_duplicate_of!)}
              >
                Vis innspill
              </button>
            </p>
          ) : null}
          {item.suggested_category ? (
            <p>
              <span className="text-muted-foreground">Foreslått kategori: </span>
              {formatSuggestedCategory(item.suggested_category)}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {item.status === 'ny' ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={() => onPatch(item.id, 'lest')}
          >
            Marker som under arbeid
          </Button>
        ) : null}
        {item.status !== 'besvart' ? (
          <Button
            type="button"
            className="min-h-11"
            disabled={pending}
            onClick={() => onPatch(item.id, 'besvart')}
          >
            Marker som løst
          </Button>
        ) : null}
        {isPersonvern ? null : (
          <>
            <Button
              type="button"
              variant="secondary"
              className="min-h-11"
              disabled={pending}
              data-testid="henvendelser-create-blog-draft"
              onClick={() => onCreateDraft(item, 'blog')}
            >
              Opprett bloggutkast
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="min-h-11"
              disabled={pending}
              data-testid="henvendelser-create-poll-draft"
              onClick={() => onCreateDraft(item, 'poll')}
            >
              Opprett avstemningsutkast
            </Button>
          </>
        )}
      </div>
    </article>
  );
}

function KontaktDetail({
  item,
  pending,
  notesDraft,
  onNotesChange,
  onPatch,
  mailtoHref,
}: {
  item: ContactMessageAdminRow;
  pending: boolean;
  notesDraft: string;
  onNotesChange: (value: string) => void;
  onPatch: (
    id: string,
    body: { status?: ContactMessageStatus; admin_notes?: string | null },
  ) => void;
  mailtoHref: string | undefined;
}) {
  return (
    <article
      className="rounded-xl border border-border bg-card p-4 shadow-sm"
      data-testid="henvendelser-kontakt-detail"
    >
      <KontaktDetailHeading item={item} />
      <p className="mt-4 whitespace-pre-wrap text-sm text-foreground">{item.message}</p>
      <KontaktDetailStatusBlock
        item={item}
        pending={pending}
        notesDraft={notesDraft}
        onNotesChange={onNotesChange}
        onPatch={onPatch}
        mailtoHref={mailtoHref}
      />
    </article>
  );
}

function KontaktPageUrl({ url }: { url: string }) {
  const href = adminSafeDisplayUrl(url);
  return (
    <p>
      <span className="text-muted-foreground">Side: </span>
      {href ? (
        <a
          href={href}
          className="break-all text-brand underline-offset-4 hover:underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          {url}
        </a>
      ) : (
        <span className="break-all text-foreground">{url}</span>
      )}
    </p>
  );
}

function KontaktDetailHeading({ item }: { item: ContactMessageAdminRow }) {
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold text-foreground">{item.name}</h3>
        <p className="text-sm text-muted-foreground">{formatWhen(item.created_at)}</p>
      </div>
      <div className="mt-3 space-y-1 text-sm text-foreground">
        <p>
          <span className="text-muted-foreground">E-post: </span>
          <EmailReveal email={item.email} mask={maskContactMessageEmail} />
        </p>
        <p>
          <span className="text-muted-foreground">Kategori: </span>
          {contactMessageCategoryLabel(item.category)}
        </p>
        {item.subject ? (
          <p>
            <span className="text-muted-foreground">Emne: </span>
            {item.subject}
          </p>
        ) : null}
        {item.page_url ? <KontaktPageUrl url={item.page_url} /> : null}
      </div>
    </>
  );
}

function KontaktDetailStatusBlock({
  item,
  pending,
  notesDraft,
  onNotesChange,
  onPatch,
  mailtoHref,
}: {
  item: ContactMessageAdminRow;
  pending: boolean;
  notesDraft: string;
  onNotesChange: (value: string) => void;
  onPatch: (
    id: string,
    body: { status?: ContactMessageStatus; admin_notes?: string | null },
  ) => void;
  mailtoHref: string | undefined;
}) {
  return (
    <div className="mt-4 space-y-3">
      <label className="block space-y-1 text-sm">
        <span className="font-medium text-foreground">Status i systemet</span>
        <Select
          value={item.status}
          onChange={(event) => onPatch(item.id, { status: event.target.value as ContactMessageStatus })}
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
          onChange={(event) => onNotesChange(event.target.value)}
          className="min-h-[6rem] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          data-testid="henvendelser-kontakt-save-notes"
          onClick={() =>
            onPatch(item.id, {
              admin_notes: notesDraft.trim() ? notesDraft.trim() : null,
            })
          }
        >
          Lagre notater
        </Button>
        {item.status === 'ny' ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={() => onPatch(item.id, { status: 'lest' })}
          >
            Marker som under arbeid
          </Button>
        ) : null}
        {item.status !== 'besvart' && item.status !== 'arkivert' ? (
          <Button
            type="button"
            className="min-h-11"
            disabled={pending}
            data-testid="henvendelser-kontakt-resolve"
            onClick={() => onPatch(item.id, { status: 'besvart' })}
          >
            Marker som løst
          </Button>
        ) : null}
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
  );
}
