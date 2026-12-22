import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { PartyLogo } from '@/components/politikere/party-logo';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import type { PublicPartyPromise } from '@/lib/party-promises/public-read.server';
import { cn } from '@/lib/utils';

type SakPartyPromisesSectionProps = {
  promises: PublicPartyPromise[];
  className?: string;
};

export function SakPartyPromisesSection({ promises, className }: SakPartyPromisesSectionProps) {
  if (promises.length === 0) return null;

  return (
    <section className={cn('space-y-3', className)} aria-labelledby="sak-partilofte-heading">
      <div className="space-y-1">
        <h2 id="sak-partilofte-heading" className="text-lg font-semibold text-foreground">
          Hva lovet partiene?
        </h2>
        <p className="text-sm text-muted-foreground">
          Utdrag fra partiprogram, hentet fra offentlig kilde. Vises når ordlyd eller tema kan knyttes til saken.
        </p>
      </div>
      <ul className="space-y-3">
        {promises.map((promise) => (
          <li key={promise.id}>
            <SurfaceCard className="p-4 sm:p-5" padded={false}>
              <PartyPromiseCard promise={promise} />
            </SurfaceCard>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PartyPromiseCard({ promise }: { promise: PublicPartyPromise }) {
  return (
    <article className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <PartyLogo partyName={promise.party_name} className="h-5 w-5" decorative />
        <span className="font-medium text-foreground">{promise.party_name}</span>
        <span className="text-xs">·</span>
        <span className="text-xs">{promise.program_title}</span>
      </div>
      <p className="text-base leading-relaxed text-foreground">{promise.promise_text}</p>
      {promise.summary ? (
        <p className="text-sm text-muted-foreground line-clamp-3">{promise.summary}</p>
      ) : null}
      <p className="text-xs text-muted-foreground">
        {promise.chapter ? (
          <>
            Kapittel: {promise.chapter}
            {promise.page_number != null ? ` · side ${promise.page_number}` : null}
          </>
        ) : promise.page_number != null ? (
          <>Side {promise.page_number}</>
        ) : null}
      </p>
      <Link
        href={promise.source_url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand hover:underline"
      >
        Kilde i partiprogram
        <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
      </Link>
    </article>
  );
}