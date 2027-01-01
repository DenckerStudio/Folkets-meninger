import { DashboardPage } from '@/components/dashboard/dashboard-page';

export default function SokLoading() {
  return (
    <DashboardPage>
      <div aria-busy="true" aria-label="Laster søk" className="contents">
        <div className="h-12 max-w-2xl motion-safe:animate-pulse rounded-2xl bg-muted" />
        <div className="mt-6 motion-safe:animate-pulse space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-muted/50" />
          ))}
        </div>
      </div>
    </DashboardPage>
  );
}