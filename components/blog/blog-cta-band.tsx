import Link from 'next/link';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { RssSubscribeButton } from '@/components/rss/rss-subscribe-button';
import { routes } from '@/lib/routes';

export function BlogCtaBand() {
  return (
    <SurfaceCard className="flex flex-col gap-4 p-4 sm:p-6">
      <div>
        <h2 className="text-lg font-semibold">Få nye forklaringer rett i innboksen</h2>
        <p className="mt-1 text-sm text-muted-foreground">Én e-post i uka når nyhetsbrevet er klart. Inntil da kan du følge oss via RSS eller opprette konto for å delta i appen.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <RssSubscribeButton defaultFeed="blogg" showIcon={false} label="Følg RSS" />
        <Link href={routes.login} className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Opprett konto</Link>
      </div>
    </SurfaceCard>
  );
}
