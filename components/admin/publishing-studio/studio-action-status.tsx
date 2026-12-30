import { cn } from '@/lib/utils';

export function StudioActionStatus({
  message,
  tone,
  className,
}: {
  message: string;
  tone: 'success' | 'error' | 'info';
  className?: string;
}) {
  return (
    <p
      className={cn(
        'rounded-lg border px-3 py-2 text-sm',
        tone === 'error'
          ? 'border-destructive/40 bg-destructive/10 text-destructive'
          : tone === 'success'
            ? 'border-border bg-muted/40 text-foreground'
            : 'border-border text-muted-foreground',
        className,
      )}
      role="status"
      aria-live="polite"
      data-testid="publiseringsstudio-action-status"
    >
      {message}
    </p>
  );
}