import { DashboardPage } from '@/components/dashboard/dashboard-page';

export default function ValgomatLoading() {
  return (
    <DashboardPage>
      <div aria-busy="true" aria-label="Laster valgomat" className="contents">
        <div className="h-8 max-w-xs animate-pulse rounded-lg bg-muted" />
        <div className="mt-6 h-64 animate-pulse rounded-2xl border border-border bg-muted/40" />
        <div className="mt-4 space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-muted/60" />
          ))}
        </div>
      </div>
    </DashboardPage>
  );
}