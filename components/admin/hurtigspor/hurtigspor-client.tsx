'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { HurtigsporItemRow, HurtigsporSettingsRow } from '@/lib/admin/hurtigspor/types';

type ApiPayload = {
  items: HurtigsporItemRow[];
  settings: HurtigsporSettingsRow;
  tableMissing?: boolean;
};

const STATE_LABEL: Record<string, string> = {
  detected: 'Oppdaget',
  generated: 'Generert',
  checks_passed: 'Sjekket',
  held: 'Holdt',
  published: 'Publisert',
  stopped: 'Stoppet',
  failed: 'Feilet',
};

export function HurtigsporClient({
  initialItemId,
  apiBase = '/api/admin/hurtigspor',
}: {
  initialItemId?: string | null;
  apiBase?: string;
}) {
  const [data, setData] = useState<ApiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(initialItemId ?? null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/items`, { cache: 'no-store' });
      const json = (await res.json()) as ApiPayload;
      setData(json);
      if (!selectedId && json.items[0]) setSelectedId(json.items[0].id);
    } finally {
      setLoading(false);
    }
  }, [apiBase, selectedId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const settings = data?.settings;
  const selected = data?.items.find((i) => i.id === selectedId) ?? null;

  async function patchSettings(patch: Partial<HurtigsporSettingsRow>) {
    const res = await fetch(`${apiBase}/settings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) await reload();
  }

  async function stopItem(id: string) {
    await fetch(`/api/admin/hurtigspor/items/${id}/stop`, { method: 'POST' });
    setMessage('Stopp signalert.');
    await reload();
  }

  async function publishNow(id: string) {
    const res = await fetch(`/api/admin/hurtigspor/items/${id}/publish-now`, { method: 'POST' });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    setMessage(json.ok ? 'Publisert.' : (json.error ?? 'Kunne ikke publisere.'));
    await reload();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 pb-16" data-testid="hurtigspor-page">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Hurtigspor</h1>
        <p className="text-sm text-muted-foreground">
          Primærkilder → kort nyhet. Skygge-modus logger og varsler uten å publisere.
        </p>
      </header>

      {data?.tableMissing ? (
        <p className="rounded-lg border border-border bg-muted/40 p-4 text-sm">
          Database-tabellen er ikke migrert ennå.
        </p>
      ) : null}

      {settings ? (
        <section className="rounded-xl border border-border bg-card p-4 space-y-4" data-testid="hurtigspor-settings">
          <h2 className="text-sm font-semibold">Innstillinger</h2>
          <div className="flex flex-col gap-3">
            <ToggleRow
              id="shadow-mode"
              label="Skygge-modus (standard)"
              checked={settings.shadowMode}
              onChange={(v) => void patchSettings({ shadowMode: v })}
            />
            <ToggleRow
              id="kill-switch"
              label="Kill switch"
              checked={settings.killSwitch}
              onChange={(v) => void patchSettings({ killSwitch: v })}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Hold: {settings.holdMinutes} min · Daglig tak: {settings.dailyCap} · Stille tid{' '}
            {settings.quietStartLocal}–{settings.quietEndLocal}
          </p>
        </section>
      ) : null}

      {message ? (
        <p className="text-sm text-muted-foreground" role="status">
          {message}
        </p>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Kø</h2>
        {loading ? (
          <p className="text-sm text-muted-foreground">Laster …</p>
        ) : (
          <ul className="space-y-2">
            {(data?.items ?? []).map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={cn(
                    'w-full rounded-xl border border-border bg-card p-3 text-left transition-colors min-h-11',
                    selectedId === item.id && 'ring-2 ring-brand/40',
                  )}
                  onClick={() => setSelectedId(item.id)}
                  data-testid={`hurtigspor-item-${item.pipelineState}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium line-clamp-2">
                      {item.generatedContent?.blogTitle ?? item.sourceDocument.title}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {STATE_LABEL[item.pipelineState] ?? item.pipelineState}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.triggeringSource} · {item.shadowRun ? 'skygge' : 'live'}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {selected ? (
        <section
          className="rounded-xl border border-border bg-card p-4 space-y-4"
          data-testid="hurtigspor-detail"
        >
          <h2 className="text-sm font-semibold">Forhåndsvisning</h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              variant="destructive"
              className="min-h-11 flex-1"
              disabled={selected.pipelineState !== 'held' || selected.shadowRun}
              onClick={() => void stopItem(selected.id)}
              data-testid="hurtigspor-stop"
            >
              Stopp
            </Button>
            <Button
              type="button"
              className="min-h-11 flex-1"
              disabled={selected.pipelineState !== 'held' || selected.shadowRun}
              onClick={() => void publishNow(selected.id)}
              data-testid="hurtigspor-publish-now"
            >
              Publiser nå
            </Button>
          </div>
          {selected.generatedContent ? (
            <article className="space-y-2 text-sm">
              <p className="font-medium">{selected.generatedContent.blogTitle}</p>
              <p className="text-muted-foreground whitespace-pre-wrap">
                {selected.generatedContent.blogBodyMd}
              </p>
              <p className="text-xs text-muted-foreground">
                X: {selected.generatedContent.xText}
              </p>
              <p className="text-xs text-muted-foreground">
                Bluesky: {selected.generatedContent.blueskyText}
              </p>
            </article>
          ) : null}
          <pre className="max-h-40 overflow-auto rounded-lg bg-muted/50 p-2 text-xs">
            {JSON.stringify(selected.internalFactReceipt, null, 2)}
          </pre>
        </section>
      ) : null}
    </div>
  );
}

function ToggleRow({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-center gap-3 motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:translate-x-0.5"
    >
      <input
        id={id}
        type="checkbox"
        className="size-5 rounded border-border"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="text-sm">{label}</span>
    </label>
  );
}