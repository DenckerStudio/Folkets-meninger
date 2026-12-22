import { DashboardPage } from '@/components/dashboard/dashboard-page';

export default function HoringerLoading() {
  return (
    <DashboardPage>
      <div aria-busy="true" aria-label="Laster høringer" className="contents">
        <div className="space-y-2">
          <div className="h-8 max-w-sm animate-pulse rounded-lg bg-muted" />
          <div className="h-5 max-w-lg animate-pulse rounded-lg bg-muted/80" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl border border-border bg-muted/50" />
          ))}
        </div>
      </div>
    </DashboardPage>
  );
}