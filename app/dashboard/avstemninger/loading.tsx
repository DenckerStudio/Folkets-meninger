import { DashboardPage } from '@/components/dashboard/dashboard-page';

export default function AvstemningerLoading() {
  return (
    <DashboardPage>
      <div aria-busy="true" aria-label="Laster avstemninger" className="contents">
        <div className="space-y-2">
          <div className="h-8 max-w-xs animate-pulse rounded-lg bg-muted" />
          <div className="h-5 max-w-md animate-pulse rounded-lg bg-muted/80" />
        </div>
        <div className="animate-pulse space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl border border-border bg-muted/50" />
          ))}
        </div>
      </div>
    </DashboardPage>
  );
}