export function SakPageDeferredFallback() {
  return (
  <div className="space-y-8 pt-4" aria-busy="true" aria-label="Laster sakens innhold">
    <div className="h-24 animate-pulse rounded-2xl bg-muted/40" />
    <div className="h-10 w-full max-w-md animate-pulse rounded-lg bg-muted/40" />
    <div className="h-64 animate-pulse rounded-2xl bg-muted/30" />
  </div>
  );
}