export function PolitikereExplorerFallback() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Laster politikere">
      <div className="h-24 rounded-2xl bg-muted/60" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="h-11 w-full rounded-xl bg-muted/60 sm:w-96" />
        <div className="h-11 w-full rounded-xl bg-muted/60 sm:w-48" />
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="min-h-[22rem] rounded-2xl border border-border bg-muted/30" />
        ))}
      </div>
    </div>
  );
}