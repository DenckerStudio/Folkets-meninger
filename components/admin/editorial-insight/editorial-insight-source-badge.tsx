import type { EditorialInsightSourceState } from '@/lib/admin/editorial-insight/types';
import { cn } from '@/lib/utils';

export function EditorialInsightSourceBadge({ state }: { state: EditorialInsightSourceState }) {
  if (state.status === 'ready') {
    return (
      <span className="text-xs font-medium text-muted-foreground" role="status">
        Data lastet
      </span>
    );
  }
  const label = state.status === 'not_configured' ? state.message : state.message;
  return (
    <span
      className={cn(
        'text-xs font-medium',
        state.status === 'unavailable' ? 'text-destructive' : 'text-muted-foreground',
      )}
      role="status"
    >
      {label}
    </span>
  );
}