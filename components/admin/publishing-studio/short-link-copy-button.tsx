'use client';

import { useState } from 'react';
import { Link2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function extractShortUrlFromShlinkResponse(json: {
  shortUrl?: string | { shortUrl?: string };
}): string | null {
  if (typeof json.shortUrl === 'string' && json.shortUrl.trim()) {
    return json.shortUrl.trim();
  }
  if (json.shortUrl && typeof json.shortUrl === 'object') {
    const nested = json.shortUrl.shortUrl;
    if (typeof nested === 'string' && nested.trim()) return nested.trim();
  }
  return null;
}

type Props = {
  longUrl: string;
  tags?: string[];
  disabled?: boolean;
  onShortUrl?: (shortUrl: string) => void;
  apiBase?: string;
};

export function ShortLinkCopyButton({
  longUrl,
  tags = ['publiseringsstudio'],
  disabled = false,
  onShortUrl,
  apiBase = '/api/admin/shlink',
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const create = async () => {
    const trimmed = longUrl.trim();
    if (!trimmed) {
      setError('Legg inn en lenke først.');
      return;
    }
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const res = await fetch(`${apiBase.replace(/\/+$/, '')}/short-urls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ longUrl: trimmed, tags }),
      });
      const json = (await res.json()) as {
        shortUrl?: string | { shortUrl?: string };
        error?: string;
      };
      const short = extractShortUrlFromShlinkResponse(json);
      if (!res.ok || !short) {
        setError(json.error ?? 'Kunne ikke opprette kortlenke.');
        return;
      }
      onShortUrl?.(short);
      try {
        await navigator.clipboard.writeText(short);
      } catch {
        // Headless E2E og noen nettlesere uten clipboard-tilgang — lenken er fortsatt opprettet.
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Kunne ikke opprette kortlenke — nettverksfeil.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11 gap-2"
        disabled={disabled || busy}
        onClick={() => void create()}
        data-testid="publiseringsstudio-short-link"
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
        {copied ? 'Kortlenke kopiert' : 'Kortlenke og kopier'}
      </Button>
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}