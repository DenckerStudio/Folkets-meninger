'use client';

import { useEffect, useState } from 'react';
import { SupportPoolHeart } from '@/components/stemme-plus/support-pool-heart';
import type { ActiveSupportPool } from '@/lib/stemme-plus/support-pool-types';

type SupportPoolSectionProps = {
  className?: string;
  /** When set (e.g. admin preview), skip network fetch. */
  previewPool?: ActiveSupportPool | null;
};

export function SupportPoolSection({ className, previewPool }: SupportPoolSectionProps) {
  const [pool, setPool] = useState<ActiveSupportPool | null>(previewPool ?? null);
  const [loading, setLoading] = useState(previewPool === undefined);

  useEffect(() => {
    if (previewPool !== undefined) {
      setPool(previewPool);
      setLoading(false);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/stemme-plus/support-pool', { cache: 'no-store' });
        const json = await res.json();
        if (!cancelled) {
          setPool(json.pool ?? null);
        }
      } catch {
        if (!cancelled) {
          setPool(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [previewPool]);

  if (loading || !pool) {
    return null;
  }

  return <SupportPoolHeart pool={pool} className={className} />;
}