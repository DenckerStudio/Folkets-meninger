import Link from 'next/link';
import { Landmark, Megaphone } from 'lucide-react';
import type { SakRelatedDiscoveryItem } from '@/lib/sak/sak-related-discovery.server';
import { cn } from '@/lib/utils';

type SakRelatedSakerHoringerProps = {
  items: SakRelatedDiscoveryItem[];
  className?: string;
};

export function SakRelatedSakerHoringer({ items, className }: SakRelatedSakerHoringerProps) {
  if (items.length === 0) return null;

  return (
    <section
      className={cn('rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5', className)}
      aria-labelledby="sak-relatert-heading"
    >
      <h2 id="sak-relatert-heading" className="text-base font-semibold text-foreground">
        Relaterte saker og høringer
      </h2>
      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={`${item.kind}-${item.id}`}>
            <Link
              href={item.href}
              className="group flex min-h-11 items-start gap-3 rounded-xl border border-border bg-muted/30 px-3 py-3 transition-colors hover:border-brand/30 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            >
              {item.kind === 'sak' ? (
                <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
              ) : (
                <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground line-clamp-2 group-hover:text-brand">
                  {item.title}
                </p>
                {item.kind === 'sak' && item.topicEvidence.length ? (
                  <p className="mt-1 text-xs text-muted-foreground">{item.topicEvidence.join(' · ')}</p>
                ) : null}
                {item.kind === 'horing' && item.subtitle ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">{item.subtitle}</p>
                ) : null}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}