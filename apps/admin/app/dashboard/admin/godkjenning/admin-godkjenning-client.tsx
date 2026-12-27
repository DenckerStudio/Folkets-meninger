'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { EditorialQueueSection } from '@/components/admin/editorial-queue-section';
import { GodkjenningReviewPane } from '@/components/admin/godkjenning-review-pane';
import { FilterTokenBar } from '@/components/ui/filter-token-bar';
import {
  GODKJENNING_QUEUE_FILTER_OPTIONS,
  godkjenningQueueTypeFilterParam,
} from '@/lib/admin/godkjenning/inbox-mapping';
import { parseGodkjenningType, type GodkjenningInboxType } from '@/lib/admin/hub-routes';
import { cn } from '@/lib/utils';

export default function AdminGodkjenningClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const type = parseGodkjenningType(searchParams.get('type'));
  const itemKey = searchParams.get('item')?.trim() ?? '';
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

  const setType = (next: GodkjenningInboxType) => {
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
  };

  return (
    <div className="min-w-0 space-y-6" data-testid="admin-godkjenning-page">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-foreground sm:text-2xl">
          <ClipboardCheck className="h-6 w-6 shrink-0 text-brand" aria-hidden />
          Utkastkø
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Én samlet liste med forhåndsvisning, intern faktakvittering og hurtigredigering. Ingenting
          publiseres uten at du godkjenner manuelt i CMS, Postiz eller Listmonk.
        </p>
      </div>
      <FilterTokenBar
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
      />

      <div
        className={cn(
          'min-w-0',
          itemKey ? 'space-y-6 lg:grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0' : '',
        )}
        data-testid="godkjenning-split-view"
      >
        <EditorialQueueSection
          key={`${typeFilter}-${queueTick}`}
          typeFilter={typeFilter}
          hideTypeFilter
          selectedItemKey={itemKey || null}
          onSelectItem={setItemKey}
          refreshToken={queueTick}
          batchEnabled={batchEnabled}
          onBatchComplete={refreshQueue}
        />
        {itemKey ? (
          <div
            className="min-w-0 max-lg:mt-4 lg:sticky lg:top-4"
            data-testid="godkjenning-review-slot"
          >
            <GodkjenningReviewPane
              itemKey={itemKey}
              onClose={() => setItemKey(null)}
              onQueueRefresh={refreshQueue}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}