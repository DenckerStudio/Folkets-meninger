export default function DetteSnakkesDetOmLoading() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-10 px-4 pb-12 pt-6 sm:px-6 lg:px-8"
      aria-busy="true"
      aria-label="Laster saker som snakkes om"
    >
      <div className="space-y-4">
        <div className="h-5 w-24 animate-pulse rounded bg-muted" />
        <div className="h-10 w-72 max-w-full animate-pulse rounded-lg bg-muted" />
        <div className="h-5 w-full max-w-xl animate-pulse rounded-lg bg-muted/80" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-48 animate-pulse rounded-2xl border border-border bg-muted/40" />
        ))}
      </div>
    </div>
  );
}