import type { ReactNode } from 'react';
import { BookOpen, Scale } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { POLL_JOURNEY_ANCHORS, readPublishedPollClaim, type PollJourneyBackground } from '@/lib/polls/poll-journey';

const sectionClass = 'scroll-mt-[calc(var(--site-header-height)+3.5rem)] space-y-3 sm:space-y-4';

function PublishedClaimText({ paragraph, structured }: { paragraph: string; structured: boolean }) {
  const claim = structured ? readPublishedPollClaim(paragraph) : null;
  if (!claim) return <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">{paragraph}</p>;
  return <div className="min-w-0 space-y-1">
    <p className="text-xs font-semibold text-muted-foreground">{claim.status}</p>
    <p className="break-words text-sm leading-relaxed text-foreground">{claim.statement}</p>
    <p className="break-words text-xs leading-relaxed text-muted-foreground">Kilde: {claim.attribution}</p>
  </div>;
}

export function PollJourneyBackgroundSections({ background, historicalContent, sources, sourceNote }: {
  background: PollJourneyBackground;
  historicalContent?: ReactNode;
  sources?: ReactNode;
  sourceNote?: string;
}) {
  const hasOverview = background.overview.length > 0 || historicalContent != null || sources != null;
  return (
    <>
      {hasOverview ? (
        <section id={POLL_JOURNEY_ANCHORS.overview} aria-labelledby="poll-journey-overview" className={sectionClass}>
          <SurfaceCard padded={false} className="space-y-4 p-4 sm:p-6">
            <div className="flex items-center gap-2">
              <BookOpen aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              <h2 id="poll-journey-overview" className="text-lg font-semibold tracking-tight">Forstå saken</h2>
            </div>
            {historicalContent ?? background.overview.map((paragraph, index) => (
              <PublishedClaimText key={index} paragraph={paragraph} structured={background.hasArguments} />
            ))}
            {sourceNote ? <p className="text-xs leading-relaxed text-muted-foreground">{sourceNote}</p> : null}
            {sources}
          </SurfaceCard>
        </section>
      ) : null}
      {background.hasArguments ? (
        <section id={POLL_JOURNEY_ANCHORS.arguments} aria-labelledby="poll-journey-arguments" className={sectionClass}>
          <div className="flex items-center gap-2">
            <Scale aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            <h2 id="poll-journey-arguments" className="text-lg font-semibold tracking-tight">Argumenter for og mot</h2>
          </div>
          <p className="text-sm text-muted-foreground">Perspektiver fra avstemningens publiserte bakgrunn, ikke en anbefaling om hva du skal stemme.</p>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 sm:gap-4">
            {([
              ['Argumenter for', background.forArguments],
              ['Argumenter mot', background.againstArguments],
            ] as const).map(([label, argumentsList]) => (
              <SurfaceCard key={label} padded={false} className="min-w-0 space-y-3 p-4 sm:p-5">
                <h3 className="text-sm font-semibold">{label}</h3>
                <ul className="divide-y divide-border">
                  {argumentsList.map((argument, index) => (
                    <li className="py-3 first:pt-0 last:pb-0" key={index}><PublishedClaimText paragraph={argument} structured /></li>
                  ))}
                </ul>
              </SurfaceCard>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
