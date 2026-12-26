'use client';

import { useEffect, useState } from 'react';
import type { SakFolkVsStortingetViewModel } from '@/lib/sak/folk-vs-stortinget-view';
import type { FolkVoteCounts } from '@/lib/alignment/types';
import { SakFolketsViljeVsStortinget } from '@/components/sak/sak-folkets-vilje-vs-stortinget';
import { describeUserStanceInFolket } from '@/lib/sak/stance-user-comparison';
import type { IssueStance } from '@/lib/stances/types';
import { cn } from '@/lib/utils';

type ApiResponse = {
  model: SakFolkVsStortingetViewModel;
  stanceFolk: FolkVoteCounts;
};

export function SakStanceInlineComparison({
  sakId,
  userStance,
  className,
}: {
  sakId: string;
  userStance: IssueStance;
  className?: string;
}) {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    void (async () => {
      try {
        const res = await fetch(`/api/sak/${encodeURIComponent(sakId)}/folk-vs-stortinget`, {
          credentials: 'same-origin',
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as ApiResponse;
        if (!cancelled) setData(json);
      } catch {
        // Comparison is optional enrichment
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sakId, userStance]);

  const folkCopy =
    data != null ? describeUserStanceInFolket({ stance: userStance, folk: data.stanceFolk }) : null;

  return (
    <div className={cn('mt-6 space-y-4', className)}>
      {folkCopy ? (
        <div
          className="rounded-xl border border-border bg-muted/30 p-4 text-center sm:text-left"
          role="status"
          aria-live="polite"
        >
          <p className="text-sm font-semibold text-foreground">{folkCopy.headline}</p>
          {folkCopy.detail ? (
            <p className="mt-1 text-sm text-muted-foreground">{folkCopy.detail}</p>
          ) : null}
        </div>
      ) : loading ? (
        <p className="text-center text-sm text-muted-foreground" role="status">
          Henter sammenligning med Folket og Stortinget…
        </p>
      ) : null}

      {data?.model && !data.model.emptyMessage ? (
        <SakFolketsViljeVsStortinget sakId={sakId} model={data.model} compact />
      ) : null}
    </div>
  );
}