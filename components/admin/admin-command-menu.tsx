'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Command as CommandPrimitive } from 'cmdk';
import { Loader2, Search, Zap } from 'lucide-react';
import { adminHubSections } from '@/lib/admin/nav';
import { ADMIN_COMMAND_GROUP_LABELS } from '@/lib/admin/command-search/group-labels';
import { filterAdminCommandQuickActionsForSearch } from '@/lib/admin/command-search/filter-quick-actions';
import { ADMIN_COMMAND_QUICK_ACTIONS } from '@/lib/admin/command-search/quick-actions';
import type {
  AdminCommandQuickActionId,
  AdminCommandSearchHit,
  AdminCommandSearchResponse,
} from '@/lib/admin/command-search/types';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const DEBOUNCE_MS = 280;

export type AdminCommandSearchFetcher = (query: string) => Promise<AdminCommandSearchResponse>;

export type AdminCommandQuickActionFetcher = (
  actionId: AdminCommandQuickActionId,
) => Promise<{ ok: boolean; message?: string; href?: string; error?: string }>;

async function defaultCommandSearchFetcher(query: string): Promise<AdminCommandSearchResponse> {
  const res = await fetch(`/api/admin/command-search?q=${encodeURIComponent(query)}`, {
    credentials: 'same-origin',
  });
  const data = (await res.json().catch(() => ({}))) as AdminCommandSearchResponse & {
    error?: string;
  };
  if (!res.ok) {
    return {
      query,
      hits: [],
      errors: [],
      fatalError: data.error ?? 'Søket feilet',
    };
  }
  return {
    query: data.query ?? query,
    hits: Array.isArray(data.hits) ? data.hits : [],
    errors: Array.isArray(data.errors) ? data.errors : [],
    fatalError:
      typeof data.fatalError === 'string' && data.fatalError.trim()
        ? data.fatalError.trim()
        : undefined,
  };
}

async function defaultQuickActionFetcher(
  actionId: AdminCommandQuickActionId,
): Promise<{ ok: boolean; message?: string; href?: string; error?: string }> {
  const res = await fetch('/api/admin/command-search/actions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ action: actionId }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    message?: string;
    href?: string;
    error?: string;
  };
  if (!res.ok) {
    return { ok: false, error: data.error ?? 'Handlingen feilet.' };
  }
  return { ok: true, message: data.message ?? 'Ferdig.', href: data.href };
}

type AdminCommandMenuProps = {
  searchFetcher?: AdminCommandSearchFetcher;
  quickActionFetcher?: AdminCommandQuickActionFetcher;
};

export function AdminCommandMenu({
  searchFetcher = defaultCommandSearchFetcher,
  quickActionFetcher = defaultQuickActionFetcher,
}: AdminCommandMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AdminCommandSearchResponse | null>(null);
  const [searchFatalError, setSearchFatalError] = useState('');
  const [pendingAction, setPendingAction] = useState<AdminCommandQuickActionId | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [actionFailed, setActionFailed] = useState(false);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k') return;
      if (!(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setOpen((value) => !value);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [open, query]);

  useEffect(() => {
    if (!open) {
      const timer = window.setTimeout(() => {
        setQuery('');
        setDebounced('');
        setResponse(null);
        setActionMessage('');
        setActionFailed(false);
        setSearchFatalError('');
      }, 0);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (debounced.length < 2) {
      setResponse(null);
      setSearchFatalError('');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setSearchFatalError('');
    void searchFetcher(debounced)
      .then((result) => {
        if (cancelled) return;
        if (result.fatalError) {
          setSearchFatalError(result.fatalError);
          setResponse(null);
        } else {
          setResponse(result);
        }
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setSearchFatalError('Søket feilet. Prøv igjen om litt.');
        setResponse(null);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debounced, open, searchFetcher]);

  const staticNavItems = useMemo(
    () =>
      adminHubSections.flatMap((section) =>
        section.items.filter((item) => item.href && item.status === 'active'),
      ),
    [],
  );

  const groupedHits = useMemo(() => {
    const hits = response?.hits ?? [];
    const groups = new Map<string, AdminCommandSearchHit[]>();
    for (const hit of hits) {
      const list = groups.get(hit.group) ?? [];
      list.push(hit);
      groups.set(hit.group, list);
    }
    return groups;
  }, [response?.hits]);

  const showStaticWhenEmpty = debounced.length < 2;

  const quickActionsForView = useMemo(() => {
    if (showStaticWhenEmpty) return ADMIN_COMMAND_QUICK_ACTIONS;
    return filterAdminCommandQuickActionsForSearch(debounced, response?.hits ?? []);
  }, [debounced, response?.hits, showStaticWhenEmpty]);

  const runQuickAction = async (actionId: AdminCommandQuickActionId) => {
    setActionBusy(true);
    setActionMessage('');
    setActionFailed(false);
    try {
      const data = await quickActionFetcher(actionId);
      if (!data.ok) {
        setActionFailed(true);
        setActionMessage(data.error ?? 'Handlingen feilet.');
        return;
      }
      setActionMessage(data.message ?? 'Ferdig.');
      if (data.href) {
        setPendingAction(null);
        go(data.href);
      }
    } finally {
      setActionBusy(false);
    }
  };

  const openQuickActionConfirm = (actionId: AdminCommandQuickActionId) => {
    setActionMessage('');
    setActionFailed(false);
    setPendingAction(actionId);
  };

  const pendingActionDef = ADMIN_COMMAND_QUICK_ACTIONS.find((row) => row.id === pendingAction);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={cn('h-11 min-h-11 gap-2 text-sm text-muted-foreground')}
        onClick={() => setOpen(true)}
        aria-label="Søk og hopp til"
      >
        <Search className="h-4 w-4 shrink-0" aria-hidden />
        <span className="hidden sm:inline">Søk og hopp til…</span>
        <kbd className="hidden rounded border border-border px-1.5 py-0.5 font-mono text-xs md:inline">
          ⌘K
        </kbd>
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Søk i admin"
        description="Finn saker, utkast, brukere, begreper, AI-minner og sider — eller kjør en handling."
        size="lg"
        className="p-0"
      >
        <CommandPrimitive
          className="flex max-h-[min(28rem,75vh)] flex-col overflow-hidden rounded-lg border border-border bg-popover"
          loop
          shouldFilter={false}
        >
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
            <CommandPrimitive.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Søk eller skriv en handling…"
              className="min-h-11 flex-1 bg-transparent py-3 text-base outline-none"
            />
            {loading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
            ) : null}
          </div>
          <CommandPrimitive.List className="max-h-[min(22rem,60vh)] overflow-y-auto p-2">
            {searchFatalError ? (
              <p className="px-2 py-3 text-sm text-destructive" role="alert">
                {searchFatalError}
              </p>
            ) : null}

            {response?.errors.length ? (
              <p className="px-2 pb-2 text-xs text-muted-foreground" role="status">
                Noen kilder svarte ikke ({response.errors.map((row) => row.source).join(', ')}).
              </p>
            ) : null}

            {showStaticWhenEmpty ? (
              <>
                <CommandPrimitive.Group
                  heading="Hurtighandlinger"
                  className="px-1 py-2 text-xs text-muted-foreground"
                >
                  {quickActionsForView.map((action) => (
                    <CommandPrimitive.Item
                      key={action.id}
                      value={`${action.label} ${action.keywords.join(' ')}`}
                      onSelect={() => openQuickActionConfirm(action.id)}
                      className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm text-foreground aria-selected:bg-muted"
                    >
                      <Zap className="h-4 w-4 text-brand" aria-hidden />
                      <span>{action.label}</span>
                    </CommandPrimitive.Item>
                  ))}
                </CommandPrimitive.Group>
                <CommandPrimitive.Group heading="Sider" className="px-1 py-2 text-xs text-muted-foreground">
                  {staticNavItems.slice(0, 12).map((item) => {
                    const Icon = item.icon;
                    return (
                      <CommandPrimitive.Item
                        key={item.id}
                        value={`${item.title} ${item.description}`}
                        onSelect={() => item.href && go(item.href)}
                        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm text-foreground aria-selected:bg-muted"
                      >
                        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
                        {item.title}
                      </CommandPrimitive.Item>
                    );
                  })}
                </CommandPrimitive.Group>
              </>
            ) : (
              <>
                {groupedHits.size === 0 && !loading ? (
                  <CommandPrimitive.Empty className="px-2 py-6 text-center text-sm text-muted-foreground">
                    Ingen treff.
                  </CommandPrimitive.Empty>
                ) : null}
                {[...groupedHits.entries()].map(([group, items]) => (
                  <CommandPrimitive.Group
                    key={group}
                    heading={ADMIN_COMMAND_GROUP_LABELS[group as AdminCommandSearchHit['group']]}
                    className="px-1 py-2 text-xs text-muted-foreground"
                  >
                    {items.map((hit) => (
                      <CommandPrimitive.Item
                        key={hit.id}
                        value={`${hit.title} ${hit.subtitle ?? ''}`}
                        onSelect={() => go(hit.href)}
                        data-command-href={hit.href}
                        className="flex min-h-11 cursor-pointer flex-col justify-center rounded-lg px-3 py-2 text-sm text-foreground aria-selected:bg-muted"
                      >
                        <span>{hit.title}</span>
                        {hit.subtitle ? (
                          <span className="text-xs text-muted-foreground">{hit.subtitle}</span>
                        ) : null}
                      </CommandPrimitive.Item>
                    ))}
                  </CommandPrimitive.Group>
                ))}
                {quickActionsForView.length > 0 ? (
                  <CommandPrimitive.Group
                    heading="Hurtighandlinger"
                    className="px-1 py-2 text-xs text-muted-foreground"
                  >
                    {quickActionsForView.map((action) => (
                      <CommandPrimitive.Item
                        key={action.id}
                        value={`handling ${action.label} ${action.keywords.join(' ')}`}
                        onSelect={() => openQuickActionConfirm(action.id)}
                        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm text-foreground aria-selected:bg-muted"
                      >
                        <Zap className="h-4 w-4 text-brand" aria-hidden />
                        {action.label}
                      </CommandPrimitive.Item>
                    ))}
                  </CommandPrimitive.Group>
                ) : null}
              </>
            )}
          </CommandPrimitive.List>
        </CommandPrimitive>
      </Dialog>

      <Dialog
        open={pendingAction !== null}
        onClose={() => {
          if (actionBusy) return;
          setPendingAction(null);
          setActionMessage('');
          setActionFailed(false);
        }}
        title={pendingActionDef?.label ?? 'Bekreft handling'}
        description={pendingActionDef?.description}
        size="md"
      >
        <div className="flex flex-col gap-3 pt-2">
          {actionMessage ? (
            <p
              className={cn(
                'text-sm',
                actionFailed ? 'text-destructive' : 'text-muted-foreground',
              )}
              role={actionFailed ? 'alert' : 'status'}
            >
              {actionMessage}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={actionBusy}
              onClick={() => {
                setPendingAction(null);
                setActionMessage('');
                setActionFailed(false);
              }}
            >
              Avbryt
            </Button>
            <Button
              type="button"
              className="min-h-11"
              disabled={actionBusy || !pendingAction}
              onClick={() => pendingAction && void runQuickAction(pendingAction)}
            >
              {actionBusy ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                  Jobber…
                </>
              ) : (
                (pendingActionDef?.confirmLabel ?? 'Bekreft')
              )}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}