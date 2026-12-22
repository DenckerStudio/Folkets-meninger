'use client';

import { useEffect, useState } from 'react';
import { resolveShareUrl } from '@/lib/share/targets';

type ShortShareState = {
  shareUrl: string;
  shortened: boolean;
  loading: boolean;
};

type ResolvedShare = {
  key: string;
  shareUrl: string;
  shortened: boolean;
};

export function useShortShareUrl(rawUrl: string, enabled: boolean): ShortShareState {
  const fallbackUrl = resolveShareUrl(rawUrl);
  const [resolved, setResolved] = useState<ResolvedShare | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    void (async () => {
      try {
        const res = await fetch('/api/share/shorten', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: fallbackUrl }),
        });
        if (!res.ok) {
          if (!cancelled) {
            setResolved({ key: fallbackUrl, shareUrl: fallbackUrl, shortened: false });
          }
          return;
        }
        const data = (await res.json()) as { shortUrl?: unknown; shortened?: unknown };
        const shortUrl =
          typeof data.shortUrl === 'string' && data.shortUrl.trim() ? data.shortUrl.trim() : fallbackUrl;
        const shortened = data.shortened === true;
        if (!cancelled) {
          setResolved({ key: fallbackUrl, shareUrl: shortUrl, shortened });
        }
      } catch {
        if (!cancelled) {
          setResolved({ key: fallbackUrl, shareUrl: fallbackUrl, shortened: false });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, fallbackUrl]);

  if (!enabled) {
    return { shareUrl: fallbackUrl, shortened: false, loading: false };
  }

  if (resolved?.key === fallbackUrl) {
    return { shareUrl: resolved.shareUrl, shortened: resolved.shortened, loading: false };
  }

  return { shareUrl: fallbackUrl, shortened: false, loading: true };
}