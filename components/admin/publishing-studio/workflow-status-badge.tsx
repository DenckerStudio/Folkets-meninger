import { workflowStatusBadge, formatScheduledAtNb } from '@/lib/admin/publishing-studio/draft-state';
import type { PublishingWorkflowStatus } from '@/lib/admin/publishing-studio/draft-state';
import { cn } from '@/lib/utils';

export function WorkflowStatusBadge({
  status,
  scheduledAt,
}: {
  status: PublishingWorkflowStatus;
  scheduledAt: string | null;
}) {
  const badge = workflowStatusBadge(status);
  const when = formatScheduledAtNb(scheduledAt);
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span
        className={cn(
          'inline-flex min-h-9 items-center rounded-full border px-3 font-medium',
          badge.tone === 'info'
            ? 'border-brand/30 bg-brand/10 text-brand'
            : 'border-border bg-muted text-foreground',
        )}
        title={badge.description}
      >
        {badge.label}
      </span>
      {when ? <span className="text-muted-foreground">Planlagt: {when}</span> : null}
    </div>
  );
}