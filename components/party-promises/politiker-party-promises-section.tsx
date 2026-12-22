import Link from 'next/link';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { PartyLogo } from '@/components/politikere/party-logo';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import type { PublicPartyPromise } from '@/lib/party-promises/public-read.server';
import { cn } from '@/lib/utils';

type PolitikerPartyPromisesSectionProps = {
  partyName: string;
  promises: PublicPartyPromise[];
  className?: string;
};

export function PolitikerPartyPromisesSection({
  partyName,
  promises,
  className,
}: PolitikerPartyPromisesSectionProps) {
  if (promises.length === 0) return null;

  const preview = promises.slice(0, 3);
  const rest = promises.slice(3);

  return (
    <details
      className={cn(
        'group rounded-2xl border border-border bg-card open:shadow-sm',
        className,
      )}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-left marker:content-none sm:px-5">
        <span className="space-y-0.5">
          <span className="block text-base font-semibold text-foreground">Hva lovet partiet?</span>
          <span className="block text-sm text-muted-foreground">
            {promises.length} løfte{promises.length === 1 ? '' : 'r'} fra {partyName} sitt program
          </span>
        </span>
        <ChevronDown
          className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="space-y-3 border-t border-border px-4 pb-4 pt-3 sm:px-5">
        <PromiseList items={preview} />
        {rest.length > 0 ? (
          <details className="rounded-xl border border-border bg-muted/20">
            <summary className="min-h-11 cursor-pointer list-none px-3 py-2.5 text-sm font-medium text-foreground marker:content-none">
              Vis {rest.length} til
            </summary>
            <div className="space-y-3 border-t border-border px-3 pb-3 pt-2">
              <PromiseList items={rest} />
            </div>
          </details>
        ) : null}
      </div>
    </details>
  );
}

function PromiseList({ items }: { items: PublicPartyPromise[] }) {
  return (
    <ul className="space-y-3">
      {items.map((promise) => (
        <li key={promise.id}>
          <SurfaceCard className="p-4" padded={false}>
            <article className="space-y-2">
              <PartyRow promise={promise} />
              <p className="text-sm leading-relaxed text-foreground line-clamp-4">
                {promise.promise_text}
              </p>
              <Link
                href={promise.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand hover:underline"
              >
                {promise.program_title}
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
              </Link>
            </article>
          </SurfaceCard>
        </li>
      ))}
    </ul>
  );
}

function PartyRow({ promise }: { promise: PublicPartyPromise }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <PartyLogo partyName={promise.party_name} className="h-4 w-4" decorative />
      <span className="font-medium text-foreground">{promise.party_name}</span>
      {promise.chapter ? <span>· {promise.chapter}</span> : null}
    </div>
  );
}