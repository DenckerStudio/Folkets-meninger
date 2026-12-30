'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type {
  NyhetsbrevDraftItem,
  NyhetsbrevSendPlan,
  NyhetsbrevWeeklySources,
} from '@/lib/admin/nyhetsbrev/types';
import type { NyhetsbrevDraftRow } from '@/lib/admin/nyhetsbrev/service';
import {
  nyhetsbrevFilterRenderableBlocks,
  renderNyhetsbrevBodyHtml,
} from '@/lib/admin/nyhetsbrev/build-html';

type ApiPaths = {
  current: string;
  patch: (id: string) => string;
  approve: (id: string) => string;
  reject: (id: string) => string;
  search: string;
  settings: string;
};

function e2eApiPaths(): ApiPaths {
  const base = '/api/e2e/nyhetsbrev';
  return {
    current: `${base}/current`,
    patch: (id) => `${base}/drafts/${id}`,
    approve: (id) => `${base}/drafts/${id}/approve`,
    reject: (id) => `${base}/drafts/${id}/reject`,
    search: `${base}/search`,
    settings: `${base}/settings`,
  };
}

type SearchResult = { id: string; title: string; url: string; kind: string };

const defaultPaths: ApiPaths = {
  current: '/api/admin/nyhetsbrev/current',
  patch: (id) => `/api/admin/nyhetsbrev/drafts/${id}`,
  approve: (id) => `/api/admin/nyhetsbrev/drafts/${id}/approve`,
  reject: (id) => `/api/admin/nyhetsbrev/drafts/${id}/reject`,
  search: '/api/admin/nyhetsbrev/search',
  settings: '/api/admin/nyhetsbrev/settings',
};

export function NyhetsbrevAdminClient({
  apiPaths,
  e2eMode = false,
}: {
  apiPaths?: ApiPaths;
  e2eMode?: boolean;
}) {
  const paths = useMemo(() => apiPaths ?? (e2eMode ? e2eApiPaths() : defaultPaths), [apiPaths, e2eMode]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState<NyhetsbrevDraftRow | null>(null);
  const [history, setHistory] = useState<NyhetsbrevDraftRow[]>([]);
  const [sendPlan, setSendPlan] = useState<NyhetsbrevSendPlan | null>(null);
  const [sendHour, setSendHour] = useState(15);
  const [sendMinute, setSendMinute] = useState(0);
  const [subject, setSubject] = useState('');
  const [intro, setIntro] = useState('');
  const [items, setItems] = useState<NyhetsbrevDraftItem[]>([]);
  const [sources, setSources] = useState<NyhetsbrevWeeklySources | null>(null);
  const [searchKind, setSearchKind] = useState<'blog' | 'poll' | 'sak'>('blog');
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [lateConfirmOpen, setLateConfirmOpen] = useState(false);

  const isDirty = useMemo(() => {
    if (!draft?.weeklySources || !sources) return false;
    return (
      subject !== draft.subject ||
      intro !== draft.introText ||
      JSON.stringify(items) !== JSON.stringify(draft.items) ||
      JSON.stringify(sources.blocks) !== JSON.stringify(draft.weeklySources.blocks)
    );
  }, [draft, sources, subject, intro, items]);

  const renderableBlocks = useMemo(() => {
    if (!sources) return [];
    return nyhetsbrevFilterRenderableBlocks(sources.blocks, items);
  }, [sources, items]);

  const emailPreviewHtml = useMemo(() => {
    if (!sources) return '';
    return renderNyhetsbrevBodyHtml({
      introText: intro,
      blocks: sources.blocks,
      items,
    });
  }, [intro, sources, items]);

  const reload = useCallback(async (options?: { preserveMessage?: boolean }) => {
    setLoading(true);
    if (!options?.preserveMessage) {
      setMessage(null);
    }
    try {
      const res = await fetch(paths.current);
      const json = (await res.json()) as {
        draft?: NyhetsbrevDraftRow | null;
        history?: NyhetsbrevDraftRow[];
        settings?: { sendHour: number; sendMinute: number };
        sendPlan?: NyhetsbrevSendPlan;
        error?: string;
      };
      if (!res.ok) {
        setMessage(json.error ?? 'Kunne ikke laste nyhetsbrev.');
        return;
      }
      setDraft(json.draft ?? null);
      setHistory(json.history ?? []);
      setSendPlan(json.sendPlan ?? null);
      if (json.settings) {
        setSendHour(json.settings.sendHour);
        setSendMinute(json.settings.sendMinute);
      }
      if (json.draft) {
        setSubject(json.draft.subject);
        setIntro(json.draft.introText);
        setItems(json.draft.items);
        setSources(json.draft.weeklySources);
      } else {
        setSubject('');
        setIntro('');
        setItems([]);
        setSources(null);
      }
    } finally {
      setLoading(false);
    }
  }, [paths]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const saveDraft = useCallback(async (): Promise<
    { ok: true; updatedAt: string } | { ok: false }
  > => {
    if (!draft?.id || !sources) return { ok: false };
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(paths.patch(draft.id), {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          expected_updated_at: draft.updatedAt,
          subject,
          intro_text: intro,
          items,
          blocks: sources.blocks,
        }),
      });
      const json = (await res.json()) as { error?: string; draft?: NyhetsbrevDraftRow };
      if (!res.ok) {
        setMessage(json.error ?? 'Kunne ikke lagre.');
        return { ok: false };
      }
      const nextUpdatedAt = json.draft?.updatedAt ?? draft.updatedAt;
      if (json.draft) {
        setDraft(json.draft);
        setSubject(json.draft.subject);
        setIntro(json.draft.introText);
        setItems(json.draft.items);
        setSources(json.draft.weeklySources);
      }
      setMessage('Lagret.');
      return { ok: true, updatedAt: nextUpdatedAt };
    } finally {
      setBusy(false);
    }
  }, [draft, sources, subject, intro, items, paths]);

  const removeItem = (id: string) => {
    if (!sources) return;
    const nextItems = items.filter((item) => item.id !== id);
    const nextBlocks = sources.blocks.map((block) => ({
      ...block,
      itemIds: block.itemIds.filter((itemId) => itemId !== id),
    }));
    setItems(nextItems);
    setSources({ ...sources, blocks: nextBlocks });
  };

  const moveItem = (id: string, direction: -1 | 1) => {
    if (!sources) return;
    const block = sources.blocks.find((b) => b.itemIds.includes(id));
    if (!block) return;
    const idx = block.itemIds.indexOf(id);
    const target = idx + direction;
    if (target < 0 || target >= block.itemIds.length) return;
    const nextIds = [...block.itemIds];
    const tmp = nextIds[idx];
    nextIds[idx] = nextIds[target]!;
    nextIds[target] = tmp!;
    const nextBlocks = sources.blocks.map((b) =>
      b.id === block.id ? { ...b, itemIds: nextIds } : b,
    );
    const ordered = nextBlocks.flatMap((b) =>
      b.itemIds
        .map((itemId) => items.find((item) => item.id === itemId))
        .filter((item): item is NyhetsbrevDraftItem => Boolean(item)),
    );
    setItems(ordered);
    setSources({ ...sources, blocks: nextBlocks });
  };

  const runSearch = async () => {
    setBusy(true);
    try {
      const params = new URLSearchParams({ q: searchQ, kind: searchKind });
      const res = await fetch(`${paths.search}?${params.toString()}`);
      const json = (await res.json()) as { results?: SearchResult[] };
      setSearchResults(json.results ?? []);
    } finally {
      setBusy(false);
    }
  };

  const addSearchResult = (result: SearchResult) => {
    if (!sources) return;
    const blockId =
      result.kind === 'blog'
        ? 'blogg'
        : result.kind === 'poll'
          ? 'avstemninger'
          : 'stortinget';
    if (items.some((item) => item.id === result.id)) return;
    const nextItem: NyhetsbrevDraftItem = {
      id: result.id,
      kind: result.kind === 'poll' ? 'poll' : result.kind === 'sak' ? 'sak' : 'blog',
      blockId,
      title: result.title,
      url: result.url,
    };
    const nextItems = [...items, nextItem];
    const nextBlocks = sources.blocks.map((block) =>
      block.id === blockId ? { ...block, itemIds: [...block.itemIds, nextItem.id] } : block,
    );
    setItems(nextItems);
    setSources({ ...sources, blocks: nextBlocks });
  };

  const approve = async (confirmLate = false) => {
    if (!draft?.id) return;
    let expectedUpdatedAt = draft.updatedAt;
    if (isDirty) {
      const saved = await saveDraft();
      if (!saved.ok) return;
      expectedUpdatedAt = saved.updatedAt;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(paths.approve(draft.id), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          expected_updated_at: expectedUpdatedAt,
          confirm_late_send: confirmLate,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        requiresConfirm?: boolean;
        sendPlan?: NyhetsbrevSendPlan;
      };
      if (res.status === 409 && json.requiresConfirm) {
        setSendPlan(json.sendPlan ?? sendPlan);
        setLateConfirmOpen(true);
        return;
      }
      if (!res.ok) {
        setMessage(json.error ?? 'Godkjenning feilet.');
        return;
      }
      setLateConfirmOpen(false);
      setMessage('Godkjent og planlagt i Listmonk.');
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    if (!draft?.id) return;
    setBusy(true);
    setLateConfirmOpen(false);
    try {
      const res = await fetch(paths.reject(draft.id), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as {
        error?: string;
        draft?: null;
        requiresListmonkCancel?: boolean;
      };
      if (!res.ok) {
        setMessage(json.error ?? 'Kunne ikke avvise.');
        return;
      }
      setMessage('Utkast avvist.');
      setDraft(null);
      setItems([]);
      setSources(null);
      setSubject('');
      setIntro('');
      setSendPlan(null);
      await reload({ preserveMessage: true });
    } finally {
      setBusy(false);
    }
  };

  const saveSettings = async () => {
    setBusy(true);
    try {
      const res = await fetch(paths.settings, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ send_hour: sendHour, send_minute: sendMinute }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMessage(json.error ?? 'Kunne ikke lagre innstillinger.');
        return;
      }
      setMessage('Sendetid oppdatert.');
      await reload();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <p className="text-muted-foreground">Laster nyhetsbrev …</p>;
  }

  return (
    <div className="space-y-6" data-testid="nyhetsbrev-admin">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-foreground">Nyhetsbrev</h1>
        <p className="text-sm text-muted-foreground">
          Ukentlig utkast genereres automatisk fredag kl. 08:00 (Europe/Oslo). Ingenting sendes før du
          trykker Godkjenn.
        </p>
        {sendPlan ? (
          <p className="text-sm text-muted-foreground" data-testid="nyhetsbrev-send-plan">
            Planlagt sending ved godkjenning: {sendPlan.labelNb}
          </p>
        ) : null}
      </header>

      {message ? (
        <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-foreground">
          {message}
        </p>
      ) : null}

      {sources?.sourceWarnings && sources.sourceWarnings.length > 0 ? (
        <div
          className="rounded-md border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-sm text-foreground"
          role="alert"
          data-testid="nyhetsbrev-source-warnings"
        >
          <p className="font-medium text-foreground">Oppmerksomhet fra generering</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
            {sources.sourceWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {!draft ? (
        <p className="text-muted-foreground">Ingen åpent nyhetsbrev-utkast akkurat nå.</p>
      ) : (
        <div className="space-y-4 rounded-xl border border-border bg-card p-4">
          <div className="grid gap-3">
            <div className="grid gap-2">
              <label className="text-sm font-medium text-foreground" htmlFor="subject">
                Emne
              </label>
              <Input
                id="subject"
                className="min-h-11"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <label className="text-sm font-medium text-foreground" htmlFor="intro">
                Innledning
              </label>
              <Textarea
                id="intro"
                className="min-h-24"
                value={intro}
                onChange={(e) => setIntro(e.target.value)}
              />
            </div>
          </div>

          {renderableBlocks.map((block) => (
            <section key={block.id} className="space-y-2" data-testid={`nyhetsbrev-block-${block.id}`}>
              <h2 className="text-lg font-semibold text-foreground">{block.title}</h2>
              <ul className="space-y-2">
                {block.itemIds.map((itemId) => {
                  const item = items.find((row) => row.id === itemId);
                  if (!item) return null;
                  return (
                    <li
                      key={item.id}
                      className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-medium text-foreground">{item.title}</p>
                        {item.teaser ? (
                          <p className="text-sm text-muted-foreground">{item.teaser}</p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-11"
                          disabled={busy}
                          onClick={() => moveItem(item.id, -1)}
                        >
                          Opp
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-11"
                          disabled={busy}
                          onClick={() => moveItem(item.id, 1)}
                        >
                          Ned
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          className="min-h-11"
                          disabled={busy || item.kind === 'stats'}
                          onClick={() => removeItem(item.id)}
                        >
                          Fjern
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          {sources ? (
            <section className="space-y-2" aria-label="Forhåndsvisning av e-post">
              <h2 className="text-lg font-semibold text-foreground">Forhåndsvisning av e-post</h2>
              <div
                className="overflow-hidden rounded-lg border border-border bg-muted/30"
                data-testid="nyhetsbrev-email-preview"
                dangerouslySetInnerHTML={{ __html: emailPreviewHtml }}
              />
            </section>
          ) : null}

          <div className="grid gap-2 rounded-lg border border-dashed border-border p-3">
            <p className="text-sm font-medium text-foreground">Legg til element</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                className="min-h-11 rounded-md border border-border bg-background px-3 text-sm"
                value={searchKind}
                onChange={(e) => setSearchKind(e.target.value as 'blog' | 'poll' | 'sak')}
              >
                <option value="blog">Blogg</option>
                <option value="poll">Avstemning</option>
                <option value="sak">Sak</option>
              </select>
              <Input
                className="min-h-11"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Søk …"
              />
              <Button type="button" className="min-h-11" disabled={busy} onClick={() => void runSearch()}>
                Søk
              </Button>
            </div>
            <ul className="space-y-1">
              {searchResults.map((result) => (
                <li key={result.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>{result.title}</span>
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-11"
                    onClick={() => addSearchResult(result)}
                  >
                    Legg til
                  </Button>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" className="min-h-11 flex-1" disabled={busy} onClick={() => void saveDraft()}>
              Lagre utkast
            </Button>
            <Button
              type="button"
              className="min-h-11 flex-1"
              disabled={busy}
              data-testid="nyhetsbrev-godkjenn"
              onClick={() => void approve(false)}
            >
              Godkjenn
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 flex-1"
              disabled={busy}
              data-testid="nyhetsbrev-avvis"
              onClick={() => void reject()}
            >
              Avvis
            </Button>
          </div>
        </div>
      )}

      {lateConfirmOpen ? (
        <div
          className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4"
          data-testid="nyhetsbrev-late-confirm"
        >
          <p className="text-sm text-foreground">
            Sendetid for utkastets uke er passert. Bekreft planlegging til{' '}
            <span className="font-medium">{sendPlan?.labelNb ?? 'valgt tidspunkt'}</span>.
          </p>
          <Button type="button" className="mt-3 min-h-11" disabled={busy} onClick={() => void approve(true)}>
            Bekreft planlagt sending
          </Button>
        </div>
      ) : null}

      <section className="space-y-2 rounded-xl border border-border bg-card p-4">
        <h2 className="text-lg font-semibold text-foreground">Sendetid (Europe/Oslo)</h2>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="text-sm font-medium text-foreground" htmlFor="send-hour">
              Time
            </label>
            <Input
              id="send-hour"
              type="number"
              className="min-h-11 w-24"
              min={0}
              max={23}
              value={sendHour}
              onChange={(e) => setSendHour(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground" htmlFor="send-minute">
              Minutt
            </label>
            <Input
              id="send-minute"
              type="number"
              className="min-h-11 w-24"
              min={0}
              max={59}
              value={sendMinute}
              onChange={(e) => setSendMinute(Number(e.target.value))}
            />
          </div>
          <Button type="button" variant="secondary" className="min-h-11" disabled={busy} onClick={() => void saveSettings()}>
            Lagre sendetid
          </Button>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">Historikk</h2>
        <ul className="space-y-1 text-sm text-muted-foreground" data-testid="nyhetsbrev-history">
          {history.map((row) => (
            <li key={row.id}>
              {row.subject} — {row.workflowStatus}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}