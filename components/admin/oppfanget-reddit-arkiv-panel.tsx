'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import {
  OppfangetDesktopTable,
  OppfangetMobileCards,
} from '@/components/admin/oppfanget-row-views';
import type { OppfangetListResponse } from '@/lib/admin/oppfanget/types';
import { REDDIT_SIGNALS_LIST_LIMIT } from '@/lib/reddit-signals/admin-map';
import { isOppfangetListResponse } from '@/lib/admin/oppfanget/view-state';
import type { ResearchBriefsByKind } from '@/lib/admin/research/service';
import type { ResearchTopicSnapshot } from '@/lib/admin/research/topic-types';
import { routes } from '@/lib/routes';

export function OppfangetRedditArkivPanel({
  redditSignalTotal,
  adminUserId,
  researchBriefsByCluster = {},
  researchTopicsByRedditId = {},
  devPreview,
}: {
  redditSignalTotal: number;
  adminUserId?: string;
  researchBriefsByCluster?: Record<string, ResearchBriefsByKind>;
  researchTopicsByCluster?: Record<string, ResearchTopicSnapshot>;
  researchTopicsByRedditId?: Record<string, ResearchTopicSnapshot>;
  devPreview?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [archive, setArchive] = useState<OppfangetListResponse | null>(null);
  const [error, setError] = useState('');

  const loadArchive = useCallback(async () => {
    setPending(true);
    setError('');
    try {
      const preview =
        devPreview === 'mock' || devPreview === 'empty' ? `&preview=${devPreview}` : '';
      const res = await fetch(`/api/admin/oppfanget?type=reddit${preview}`);
      if (!res.ok) {
        setError('Kunne ikke åpne Reddit-arkivet');
        return;
      }
      const json: unknown = await res.json();
      if (!isOppfangetListResponse(json)) {
        setError('Kunne ikke åpne Reddit-arkivet');
        return;
      }
      setArchive(json);
    } catch {
      setError('Kunne ikke åpne Reddit-arkivet');
    } finally {
      setPending(false);
    }
  }, [devPreview]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && !archive && !pending) {
      void loadArchive();
    }
  };

  const rows = archive?.rows ?? [];

  return (
    <section
      className="rounded-xl border border-dashed border-border bg-muted/10 p-4"
      data-testid="oppfanget-reddit-arkiv"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Reddit-arkiv</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Innsamling fra Reddit er satt på pause. Historiske Reddit-signaler ligger fortsatt i arkivet (
            {redditSignalTotal} {redditSignalTotal === 1 ? 'rad' : 'rader'}). Dette er interessesignal, ikke
            offentlig mening.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Eldre visninger:{' '}
            <Link href={`${routes.adminResearch}?view=signaler`} className="text-brand underline-offset-2 hover:underline">
              signalliste
            </Link>
            {' · '}
            <Link href={`${routes.adminResearch}?view=temaer`} className="text-brand underline-offset-2 hover:underline">
              temaklynger
            </Link>
          </p>
        </div>
        <button
          type="button"
          onClick={toggle}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted/50"
          aria-expanded={open}
          data-testid="oppfanget-reddit-arkiv-toggle"
        >
          {open ? (
            <>
              <ChevronUp className="h-4 w-4" aria-hidden />
              Skjul arkiv
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" aria-hidden />
              Vis arkiv
            </>
          )}
        </button>
      </div>

      {open ? (
        <div className="mt-4 space-y-4">
          {pending ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Laster Reddit-arkiv…
            </p>
          ) : null}
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          {!pending && rows.length === 0 && !error ? (
            <p className="text-sm text-muted-foreground">Ingen Reddit-rader i arkivet.</p>
          ) : null}
          {archive?.redditArchiveLimited ? (
            <p className="text-sm text-muted-foreground" data-testid="oppfanget-reddit-arkiv-limit">
              Viser de {REDDIT_SIGNALS_LIST_LIMIT.toLocaleString('nb-NO')} nyeste radene. Arkivet inneholder
              flere historiske Reddit-signaler.
            </p>
          ) : null}
          {rows.length > 0 ? (
            <>
              <OppfangetMobileCards
                rows={rows}
                adminUserId={adminUserId}
                researchBriefsByCluster={researchBriefsByCluster}
                researchTopicsByCluster={{}}
                researchTopicsByRedditId={researchTopicsByRedditId}
                devPreview={devPreview}
              />
              <OppfangetDesktopTable
                rows={rows}
                adminUserId={adminUserId}
                researchBriefsByCluster={researchBriefsByCluster}
                researchTopicsByCluster={{}}
                researchTopicsByRedditId={researchTopicsByRedditId}
                devPreview={devPreview}
              />
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}