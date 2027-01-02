'use client';

import type React from 'react';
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
  draft: 'Utkast',
};

const SOURCE_LABEL: Record<string, string> = {
  regjeringen_rss: 'Regjeringen',
  lovdata: 'Lovdata',
  stortinget: 'Stortinget',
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
          Én primærkilde om gangen → kort bloggpost og SoMe. Med skygge-modus på logges alt; ingenting
          publiseres før du skrur skygge av (kill switch stopper også varsler).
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
              label="Kill switch (stopper deteksjon og varsler)"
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
                    {SOURCE_LABEL[item.triggeringSource] ?? item.triggeringSource} ·{' '}
                    {settings?.shadowMode ? 'skygge' : 'live'}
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
              disabled={
                selected.pipelineState !== 'held' ||
                settings?.shadowMode === true ||
                settings?.killSwitch === true
              }
              onClick={() => void stopItem(selected.id)}
              data-testid="hurtigspor-stop"
            >
              Stopp
            </Button>
            <Button
              type="button"
              className="min-h-11 flex-1"
              disabled={
                selected.pipelineState !== 'held' ||
                settings?.shadowMode === true ||
                settings?.killSwitch === true
              }
              onClick={() => void publishNow(selected.id)}
              data-testid="hurtigspor-publish-now"
            >
              Publiser nå
            </Button>
          </div>
          {selected.generatedContent ? (
            <article className="space-y-2 text-sm">
              <p className="font-medium">{selected.generatedContent.blogTitle}</p>
              <MarkdownPreview md={selected.generatedContent.blogBodyMd} />
              <p className="text-xs text-muted-foreground">
                X: {selected.generatedContent.xText}
              </p>
              <p className="text-xs text-muted-foreground">
                Bluesky: {selected.generatedContent.blueskyText}
              </p>
            </article>
          ) : null}
          <FactReceiptView receipt={selected.internalFactReceipt} />
        </section>
      ) : null}
    </div>
  );
}

function MarkdownPreview({ md }: { md: string }) {
  const linkPattern = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g;
  const parts: Array<string | { label: string; href: string }> = [];
  let last = 0;
  for (const match of md.matchAll(linkPattern)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(md.slice(last, index));
    parts.push({ label: match[1], href: match[2] });
    last = index + match[0].length;
  }
  if (last < md.length) parts.push(md.slice(last));
  return (
    <div className="text-muted-foreground whitespace-pre-wrap text-sm space-y-2">
      {parts.map((part, i) =>
        typeof part === 'string' ? (
          <span key={i}>{part}</span>
        ) : (
          <a
            key={i}
            href={part.href}
            className="text-brand underline underline-offset-2"
            target="_blank"
            rel="noreferrer"
          >
            {part.label}
          </a>
        ),
      )}
    </div>
  );
}

function formatReceiptValue(value: unknown): React.ReactNode {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'ja' : 'nei';
  if (typeof value === 'number' || typeof value === 'string') return String(value);
  if (Array.isArray(value)) {
    return value.map((entry, index) => (
      <span key={index}>
        {index > 0 ? ', ' : null}
        {formatReceiptValue(entry)}
      </span>
    ));
  }
  if (typeof value === 'object') {
    return (
      <ul className="mt-1 space-y-1 pl-3">
        {Object.entries(value as Record<string, unknown>).map(([nestedKey, nestedValue]) => (
          <li key={nestedKey}>
            <span className="font-medium text-foreground">{nestedKey}: </span>
            <span className="text-muted-foreground">{formatReceiptValue(nestedValue)}</span>
          </li>
        ))}
      </ul>
    );
  }
  return String(value);
}

function FactReceiptView({ receipt }: { receipt: Record<string, unknown> }) {
  const entries = Object.entries(receipt).filter(([k]) => k !== 'schema');
  if (entries.length === 0) {
    return <p className="text-xs text-muted-foreground">Ingen fakta-kvittering ennå.</p>;
  }
  return (
    <dl className="grid gap-2 rounded-lg bg-muted/50 p-3 text-xs">
      {entries.map(([key, value]) => (
        <div key={key}>
          <dt className="font-medium text-foreground">{key}</dt>
          <dd className="text-muted-foreground break-words">{formatReceiptValue(value)}</dd>
        </div>
      ))}
    </dl>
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