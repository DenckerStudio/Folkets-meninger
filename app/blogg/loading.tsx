export default function BloggLoading() {
  return (
    <div aria-busy="true" aria-label="Laster blogg" className="mx-auto max-w-3xl space-y-6 px-4">
      <div className="h-10 max-w-md motion-safe:animate-pulse rounded-lg bg-muted" />
      <div className="h-5 max-w-xl motion-safe:animate-pulse rounded-lg bg-muted" />
      <div className="space-y-4 pt-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-28 motion-safe:animate-pulse rounded-2xl border border-border bg-card" />
        ))}
      </div>
    </div>
  );
}
