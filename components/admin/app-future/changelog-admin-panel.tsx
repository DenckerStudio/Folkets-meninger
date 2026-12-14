'use client';

import { type TransitionStartFunction } from 'react';
import { AdminToast, useAdminToast } from '@/components/admin/app-future/admin-toast';
import { ChangelogPublishedPanel } from '@/components/admin/app-future/changelog-published-panel';
import {
  ChangelogUnpublishedWorkflow,
  type PublishedPanelContext,
} from '@/components/admin/app-future/changelog-unpublished-panel';
import type { ChangelogEntry } from '@/lib/appens-fremtid/constants';

export function ChangelogAdminPanel({
  entries: _entries,
  pending,
  loadFailed,
  onChanged,
  onError,
  startTransition,
}: {
  entries: ChangelogEntry[];
  pending: boolean;
  loadFailed?: boolean;
  onChanged: () => void;
  onError: (error: string) => void;
  startTransition: TransitionStartFunction;
}) {
  const { message, variant, toast } = useAdminToast();

  const renderPublished = (ctx: PublishedPanelContext) => (
    <ChangelogPublishedPanel
      entries={ctx.entries}
      loadError={ctx.loadError}
      loadFailed={loadFailed}
      pending={pending || ctx.pending}
      onReload={ctx.reload}
      onChanged={onChanged}
      onError={onError}
      startTransition={startTransition}
      toast={toast}
    />
  );

  return (
    <>
      <ChangelogUnpublishedWorkflow
        pending={pending}
        loadFailed={loadFailed}
        onChanged={onChanged}
        onError={onError}
        startTransition={startTransition}
        renderPublished={renderPublished}
      />
      <AdminToast message={message} variant={variant} />
    </>
  );
}