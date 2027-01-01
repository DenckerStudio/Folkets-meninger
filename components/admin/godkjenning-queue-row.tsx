'use client';

import { MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  EDITORIAL_CONTENT_TYPE_LABELS,
  type EditorialQueueContentType,
  type EditorialQueueItem,
} from '@/lib/admin/redaksjonspult/types';
import { formatQueueAgeLabel } from '@/lib/admin/godkjenning/queue-age';
import { QueueContentTypeIcon } from '@/lib/admin/godkjenning/queue-content-type-icon';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type GodkjenningQueueRowProps = {
  item: EditorialQueueItem;
  selected?: boolean;
  batchSelect?: boolean;
  batchChecked?: boolean;
  onBatchToggle?: () => void;
  onApprove: () => void;
  onReject?: () => void;
  onEdit?: () => void;
  onArchive?: () => void;
  onRestore?: () => void;
  archiveMode?: boolean;
};

export function GodkjenningQueueRow({
  item,
  selected = false,
  batchSelect = false,
  batchChecked = false,
  onBatchToggle,
  onApprove,
  onReject,
  onEdit,
  onArchive,
  onRestore,
  archiveMode = false,
}: GodkjenningQueueRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const restorable = item.canRestoreFromQueueArchive || item.canRestoreExpiredBlog;
  const newBlog = item.status === 'ny' && (item.contentType === 'blogginnlegg' || item.contentType === 'om-folkets-meninger');

  return (
    <article
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-2xl border bg-card px-3 py-3 shadow-sm transition-colors motion-reduce:transition-none',
        selected ? 'border-brand ring-1 ring-brand/30' : 'border-border',
      )}
      data-testid={`godkjenning-queue-row-${item.key.replaceAll(':', '--')}`}
    >
      {batchSelect ? (
        <label className="flex min-h-11 min-w-11 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-border"
            checked={batchChecked}
            onChange={onBatchToggle}
            data-testid={`godkjenning-batch-${item.key.replaceAll(':', '--')}`}
            aria-label="Velg til batch"
          />
        </label>
      ) : (
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted/50 text-brand"
          aria-hidden
        >
          <QueueContentTypeIcon type={item.contentType} />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">{item.title}</p>
        <p className="truncate text-xs text-muted-foreground">
          {EDITORIAL_CONTENT_TYPE_LABELS[item.contentType]}{newBlog ? ' · Nytt utkast' : ''}
          {item.hint ? ` · ${item.hint}` : ''} · {formatQueueAgeLabel(item.updatedAt)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {archiveMode ? (
          restorable && onRestore ? (
            <button
              type="button"
              onClick={onRestore}
              className={cn(
                'inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-3 text-sm font-medium text-brand-foreground hover:opacity-90',
                VURDER_FOCUS_RING,
              )}
              data-testid={`godkjenning-restore-${item.key.replaceAll(':', '--')}`}
            >
              Gjenopprett
            </button>
          ) : (
            <button
              type="button"
              onClick={onApprove}
              className={cn(
                'inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-3 text-sm font-medium text-brand-foreground hover:opacity-90',
                VURDER_FOCUS_RING,
              )}
              data-testid={`godkjenning-archive-open-${item.key.replaceAll(':', '--')}`}
            >
              Åpne
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={onApprove}
            className={cn(
              'inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-3 text-sm font-medium text-brand-foreground hover:opacity-90',
              VURDER_FOCUS_RING,
            )}
            data-testid={`godkjenning-open-${item.key.replaceAll(':', '--')}`}
          >
            {newBlog ? 'Vurder' : 'Godkjenn'}
          </button>
        )}
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger
            className={cn(
              'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border text-foreground hover:bg-muted/40',
              VURDER_FOCUS_RING,
            )}
            aria-label="Flere handlinger"
            data-testid={`godkjenning-overflow-${item.key.replaceAll(':', '--')}`}
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {!archiveMode && onReject ? (
              <DropdownMenuItem onSelect={onReject}>Avvis</DropdownMenuItem>
            ) : null}
            {!archiveMode && onEdit ? (
              <DropdownMenuItem onSelect={onEdit}>Rediger</DropdownMenuItem>
            ) : null}
            {!archiveMode && onArchive ? (
              <DropdownMenuItem onSelect={onArchive}>Arkiver</DropdownMenuItem>
            ) : null}
            {archiveMode && restorable && onRestore ? (
              <DropdownMenuItem onSelect={onRestore}>Angre / Gjenopprett</DropdownMenuItem>
            ) : null}
            {archiveMode && (!restorable || item.canRestoreExpiredBlog) && onApprove ? (
              <DropdownMenuItem onSelect={onApprove}>Åpne</DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  );
}