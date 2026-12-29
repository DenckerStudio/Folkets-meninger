'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ExternalLink } from 'lucide-react';
import type { AdminOpsToolConfig } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { DEFAULT_SHLINK_BASE_URL } from '@/lib/admin/shlink/defaults';
import { AdminResponsiveDataTable } from '@/components/admin/responsive-data-table';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { nb } from 'date-fns/locale';

type ShortUrlRow = {
  shortCode: string;
  shortUrl: string;
  longUrl: string;
  dateCreated: string | null;
  tags: string[];
  visitCount: number;
};

type ListPayload =
  | {
      configured: boolean;
      baseUrl: string;
      shortUrls: ShortUrlRow[];
      error?: string;
    }
  | { error: string };

const SUGGESTED_TAGS = ['nyhetsbrev', 'sosiale-medier', 'kampanje'] as const;

function formatCreatedAt(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return format(date, 'd. MMM yyyy HH:mm', { locale: nb });
}

type AdminShlinkPanelProps = {
  tool: AdminOpsToolConfig;
  /** Standard `/api/admin/shlink` — overstyres i E2E. */
  apiBase?: string;
};

export function AdminShlinkPanel({ tool, apiBase = '/api/admin/shlink' }: AdminShlinkPanelProps) {
  const shortUrlsPath = `${apiBase.replace(/\/+$/, '')}/short-urls`;
  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<ListPayload | null>(null);
  const [longUrl, setLongUrl] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [formError, setFormError] = useState('');
  const [formBusy, setFormBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(shortUrlsPath);
      const data = (await res.json()) as ListPayload;
      setPayload(data);
    } catch {
      setPayload({ error: 'Kunne ikke laste kortlenker' });
    } finally {
      setLoading(false);
    }
  }, [shortUrlsPath]);

  useEffect(() => {
    void load();
  }, [load]);

  const baseUrl =
    payload && 'baseUrl' in payload && payload.baseUrl
      ? payload.baseUrl
      : tool.url ?? DEFAULT_SHLINK_BASE_URL;

  const copyShortUrl = async (row: ShortUrlRow) => {
    try {
      await navigator.clipboard.writeText(row.shortUrl);
      setCopiedCode(row.shortCode);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      setFormError('Kunne ikke kopiere automatisk. Kopier lenken manuelt.');
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    setFormBusy(true);
    const tags = tagsInput
      .split(',')
      .map((tag) => tag.trim().toLowerCase())
      .filter(Boolean);
    try {
      const res = await fetch(shortUrlsPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          longUrl: longUrl.trim(),
          customSlug: customSlug.trim() || undefined,
          tags: tags.length > 0 ? tags : undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error ?? 'Kunne ikke opprette kortlenke');
        return;
      }
      setLongUrl('');
      setCustomSlug('');
      setTagsInput('');
      await load();
    } catch {
      setFormError('En feil oppstod ved opprettelse');
    } finally {
      setFormBusy(false);
    }
  };

  if (loading) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Laster kortlenker …
      </p>
    );
  }

  if (payload && 'error' in payload && !('configured' in payload)) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
        <p className="text-sm text-destructive" role="alert">
          {payload.error}
        </p>
      </div>
    );
  }

  if (payload && 'configured' in payload && !payload.configured) {
    return (
      <div className="space-y-4 rounded-xl border border-dashed border-border bg-muted/20 p-6">
        <h2 className="text-sm font-semibold text-foreground">
          {tool.label} ({tool.toolName})
        </h2>
        <p className="text-sm text-muted-foreground">{tool.description}</p>
        <p className="text-sm text-muted-foreground">
          Sett{' '}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">SHLINK_API_KEY</code>{' '}
          på serveren for å liste og opprette kortlenker. Valgfritt:{' '}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
            SHLINK_BASE_URL
          </code>{' '}
          (standard {baseUrl}).
        </p>
        <a
          href={baseUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/50',
            VURDER_FOCUS_RING,
          )}
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          Åpne Shlink
        </a>
      </div>
    );
  }

  const shortUrls = payload && 'shortUrls' in payload ? payload.shortUrls : [];
  const listError = payload && 'error' in payload ? payload.error : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            {tool.label} ({tool.toolName})
          </h2>
          <p className="text-sm text-muted-foreground">{tool.description}</p>
        </div>
        <a
          href={baseUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/50',
            VURDER_FOCUS_RING,
          )}
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          Åpne Shlink
        </a>
      </div>

      <form
        onSubmit={(e) => void submit(e)}
        className="space-y-4 rounded-xl border border-border bg-card p-6"
      >
        <h3 className="text-sm font-semibold text-foreground">Opprett ny kortlenke</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span className="font-medium text-foreground">Mål-URL</span>
            <input
              type="url"
              required
              value={longUrl}
              onChange={(e) => setLongUrl(e.target.value)}
              placeholder="https://www.folkets-meninger.no/…"
              className="min-h-11 rounded-lg border border-border bg-background px-3"
              autoComplete="off"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-foreground">Egen slug (valgfritt)</span>
            <input
              type="text"
              value={customSlug}
              onChange={(e) => setCustomSlug(e.target.value)}
              placeholder="vinter-kampanje"
              className="min-h-11 rounded-lg border border-border bg-background px-3"
              autoComplete="off"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-foreground">Tagger (kommaseparert)</span>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder={SUGGESTED_TAGS.join(', ')}
              className="min-h-11 rounded-lg border border-border bg-background px-3"
              autoComplete="off"
            />
          </label>
        </div>
        {formError ? (
          <p className="text-sm text-destructive" role="alert">
            {formError}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={formBusy}
          className={cn(
            'inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:bg-brand/90 disabled:opacity-60',
            VURDER_FOCUS_RING,
          )}
        >
          {formBusy ? 'Oppretter …' : 'Opprett kortlenke'}
        </button>
      </form>

      {listError ? (
        <p className="text-sm text-destructive" role="alert">
          {listError}
        </p>
      ) : null}

      {shortUrls.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Ingen kortlenker ennå.
        </p>
      ) : (
        <AdminResponsiveDataTable
          data-testid="admin-shlink-short-urls"
          rows={shortUrls}
          getRowKey={(row) => row.shortCode}
          columns={[
            {
              id: 'shortUrl',
              header: 'Kort-URL',
              mobileLabel: 'Kort-URL',
              cell: (row) => (
                <ShortUrlCopyCell
                  row={row}
                  copied={copiedCode === row.shortCode}
                  onCopy={() => void copyShortUrl(row)}
                />
              ),
            },
            {
              id: 'longUrl',
              header: 'Mål',
              mobileLabel: 'Mål',
              cell: (row) => (
                <a
                  href={row.longUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-brand hover:underline"
                >
                  {row.longUrl}
                </a>
              ),
            },
            {
              id: 'visits',
              header: 'Klikk',
              mobileLabel: 'Klikk',
              headerClassName: 'text-right',
              className: 'text-right tabular-nums',
              cell: (row) => row.visitCount.toLocaleString('nb-NO'),
            },
            {
              id: 'tags',
              header: 'Tagger',
              mobileLabel: 'Tagger',
              cell: (row) => (
                <span className="text-muted-foreground">
                  {row.tags.length > 0 ? row.tags.join(', ') : '—'}
                </span>
              ),
            },
            {
              id: 'created',
              header: 'Opprettet',
              mobileLabel: 'Opprettet',
              cell: (row) => (
                <span className="text-muted-foreground whitespace-nowrap">
                  {formatCreatedAt(row.dateCreated)}
                </span>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}

function ShortUrlCopyCell({
  row,
  copied,
  onCopy,
}: {
  row: ShortUrlRow;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={row.shortUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="font-mono text-xs text-brand hover:underline sm:text-sm"
      >
        {row.shortUrl}
      </a>
      <button
        type="button"
        onClick={onCopy}
        className={cn(
          'inline-flex min-h-9 items-center rounded-md border border-border px-2.5 text-xs font-medium hover:bg-muted/50',
          VURDER_FOCUS_RING,
        )}
      >
        {copied ? 'Kopiert' : 'Kopier'}
      </button>
    </div>
  );
}