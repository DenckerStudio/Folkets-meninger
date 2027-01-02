'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { EditorialQueueSection, type QueueView } from '@/components/admin/editorial-queue-section';
import { GodkjenningReviewPane } from '@/components/admin/godkjenning-review-pane';
import { FilterTokenBar } from '@/components/ui/filter-token-bar';
import {
  GODKJENNING_QUEUE_FILTER_OPTIONS,
  godkjenningQueueTypeFilterParam,
} from '@/lib/admin/godkjenning/inbox-mapping';
import { parseGodkjenningType, type GodkjenningInboxType } from '@/lib/admin/hub-routes';
import {
  defaultGodkjenningClientApiPaths,
  type GodkjenningClientApiPaths,
} from '@/lib/admin/godkjenning/api-paths';
import { cn } from '@/lib/utils';

type AdminGodkjenningClientProps = {
  apiPaths?: GodkjenningClientApiPaths;
  embedded?: boolean;
  /** Bloggutkast is a fixed view of the canonical queue, not a second list. */
  fixedType?: 'blogginnlegg';
};

export default function AdminGodkjenningClient({
  apiPaths = defaultGodkjenningClientApiPaths,
  embedded = false,
  fixedType,
}: AdminGodkjenningClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const type = fixedType ?? parseGodkjenningType(searchParams.get('type'));
  const requestedItemKey = searchParams.get('item')?.trim() ?? '';
  const itemKey = fixedType && !requestedItemKey.startsWith('blogginnlegg:') ? '' : requestedItemKey;
  const pollId = fixedType ? '' : searchParams.get('pollId')?.trim() ?? '';
  const queueView: QueueView = searchParams.get('view') === 'archive' ? 'archive' : 'pending';
  const [queueTick, setQueueTick] = useState(0);

  const typeFilter = godkjenningQueueTypeFilterParam(type);
  const batchEnabled =
    type === 'vurdering' || type === 'sammendrag' || type === 'oversettelser';

  const replaceQuery = useCallback(
    (mutate: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams.toString());
      mutate(params);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const setQueueView = (next: QueueView) => {
    if (next === queueView) return;
    const params = new URLSearchParams(window.location.search);
    params.set('view', next);
    if (fixedType) params.delete('item');
    // Next's App Router integrates same-path history updates with useSearchParams.
    // View is client-only, so do not trigger a redundant server render.
    window.history.pushState(null, '', `${pathname}?${params.toString()}`);
  };

  const setType = (next: GodkjenningInboxType) => {
    if (fixedType) return;
    replaceQuery((params) => {
      if (next === 'alle') params.delete('type');
      else params.set('type', next);
      params.delete('item');
    });
  };

  const setItemKey = useCallback(
    (next: string | null) => {
      replaceQuery((params) => {
        if (next) params.set('item', next);
        else params.delete('item');
      });
    },
    [replaceQuery],
  );

  const refreshQueue = () => {
    setQueueTick((value) => value + 1);
    router.refresh();
  };

  const vekkerklokkeFilterHref = useMemo(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('type', 'vekkerklokke-rapport');
    params.delete('item');
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }, [pathname, searchParams]);

  const Heading = embedded ? 'h3' : 'h1';

  return (
    <div className="min-w-0 space-y-6" data-testid="admin-godkjenning-page">
      <div>
        <Heading className="flex items-center gap-2 text-xl font-bold text-foreground sm:text-2xl">
          <ClipboardCheck className="h-6 w-6 shrink-0 text-brand" aria-hidden />
          {fixedType ? 'Bloggutkast til vurdering' : 'Utkast til godkjenning'}
        </Heading>
        <p className="mt-1 text-sm text-muted-foreground">
          {fixedType
            ? 'Samme godkjenningskø, filtrert på lagrede bloggutkast. Se aktive utkast eller arkivet her. Kildemanus som bare er forhåndsvist, er ikke lagret. Ingenting publiseres uten manuell godkjenning.'
            : 'Én samlet liste med forhåndsvisning, intern faktakvittering og hurtigredigering. Ingenting publiseres uten at du godkjenner manuelt i CMS, Postiz eller Listmonk.'}
        </p>
        {!fixedType && <p className="mt-2">
          <Link
            href={vekkerklokkeFilterHref}
            className="text-sm font-medium text-brand underline-offset-4 hover:underline"
            data-testid="godkjenning-link-vekkerklokke"
          >
            Rapportutkast (vekkerklokke)
          </Link>
        </p>}
      </div>
      {!fixedType && <FilterTokenBar
        aria-label="Filtrer utkastkø etter type"
        className={cn('max-w-full')}
        tokens={[
          {
            id: 'type',
            label: 'Type',
            value: type,
            options: GODKJENNING_QUEUE_FILTER_OPTIONS.map((row) => ({
              value: row.value,
              label: row.label,
            })),
            onChange: (value) => setType(parseGodkjenningType(value)),
          },
        ]}
      />}

      <div
        className={cn(
          'min-w-0',
          itemKey ? 'space-y-6 lg:grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0' : '',
        )}
        data-testid="godkjenning-split-view"
      >
        <EditorialQueueSection
          key={typeFilter}
          typeFilter={typeFilter}
          queueView={queueView}
          onQueueViewChange={setQueueView}
          hideTypeFilter
          selectedItemKey={itemKey || null}
          onSelectItem={setItemKey}
          refreshToken={queueTick}
          batchEnabled={batchEnabled}
          onBatchComplete={refreshQueue}
          queueApiPath={apiPaths.queue}
          batchApiPath={apiPaths.batch}
          highlightPollId={pollId || null}
          className={itemKey ? 'max-lg:hidden' : undefined}
        />
        {itemKey ? (
          <div
            className="min-w-0 lg:sticky lg:top-4"
            data-testid="godkjenning-review-slot"
          >
            <GodkjenningReviewPane
              itemKey={itemKey}
              apiPaths={apiPaths}
              showBackOnMobile
              onClose={() => setItemKey(null)}
              onQueueRefresh={refreshQueue}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}