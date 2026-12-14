import type { ReactNode } from 'react';
import {
  blogArgumentMapWeekLabel,
  type BlogArgumentMapRow,
  type BlogArgumentMapSnapshot,
} from '@/lib/blog/argument-map';
import {
  blogArgumentBarPercent,
  blogArgumentDeltaVisual,
} from '@/lib/blog/argument-map-display';
import { cn } from '@/lib/utils';

type BlogArgumentMapProps = {
  snapshot: BlogArgumentMapSnapshot;
  className?: string;
};

function DeltaBadge({ row }: { row: BlogArgumentMapRow }) {
  const visual = blogArgumentDeltaVisual(row);
  if (visual.kind === 'none') return null;

  if (visual.kind === 'new') {
    return (
      <span className="shrink-0 rounded-md bg-[#00205b]/10 px-1.5 py-0.5 text-xs font-medium text-[#00205b]">
        ny
      </span>
    );
  }

  const label = visual.kind === 'up' ? `Opp ${visual.value}` : `Ned ${visual.value}`;
  const arrow = visual.kind === 'up' ? '↑' : '↓';

  return (
    <span
      className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-[#001433]/70"
      aria-label={label}
    >
      <span aria-hidden>{arrow}</span>
      <span className="tabular-nums">{visual.value}</span>
    </span>
  );
}

function ArgumentColumn({
  title,
  sectionId,
  items,
  accentClass,
  barClass,
}: {
  title: string;
  sectionId: string;
  items: BlogArgumentMapRow[];
  accentClass: string;
  barClass: string;
}) {
  const maxCount = items.reduce((max, row) => Math.max(max, row.count), 0);

  return (
    <section aria-labelledby={sectionId} className="min-w-0 flex-1">
      <h3 id={sectionId} className={cn('mb-3 text-sm font-semibold', accentClass)}>
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-[#001433]/65">Ingen argument registrert.</p>
      ) : (
        <ul className="space-y-4">
          {items.map((row) => {
            const width = blogArgumentBarPercent(row.count, maxCount);
            return (
              <li key={`${sectionId}-${row.argument}`} className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 text-sm leading-snug text-[#001433]">{row.argument}</p>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <DeltaBadge row={row} />
                    <span className="text-sm font-semibold tabular-nums text-[#001433]">
                      {row.count}
                    </span>
                  </div>
                </div>
                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-[#00205b]/8"
                  role="presentation"
                >
                  <div
                    className={cn('h-full rounded-full', barClass)}
                    style={{ width: `${width}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const SOURCE_LABELS: { key: keyof BlogArgumentMapSnapshot['source_counts']; label: string }[] = [
  { key: 'horingssvar', label: 'Høringssvar' },
  { key: 'stortinget', label: 'Stortinget' },
  { key: 'rss', label: 'RSS' },
  { key: 'kommentarer', label: 'Kommentarer' },
];

export function BlogArgumentMap({ snapshot, className }: BlogArgumentMapProps) {
  const weekLabel = blogArgumentMapWeekLabel(snapshot.week_start);

  return (
    <section
      aria-labelledby="blog-argument-map-heading"
      className={cn(
        'rounded-2xl border border-[#00205b]/12 bg-white p-5 shadow-sm sm:p-6',
        className,
      )}
    >
      <header className="border-b border-[#00205b]/10 pb-4">
        <h2 id="blog-argument-map-heading" className="text-xl font-bold text-[#001433]">
          Argumentkart
        </h2>
        <p className="mt-1 text-sm text-[#001433]/70">
          <span className="font-medium text-[#001433]">{snapshot.theme}</span>
          <span aria-hidden> · </span>
          <span>{weekLabel}</span>
        </p>
      </header>

      <div className="mt-5 flex flex-col gap-8 md:flex-row md:gap-6">
        <ArgumentColumn
          title="For"
          sectionId="blog-argument-map-for"
          items={snapshot.arguments_for}
          accentClass="text-[#00205b]"
          barClass="bg-[#00205b]"
        />
        <ArgumentColumn
          title="Mot"
          sectionId="blog-argument-map-mot"
          items={snapshot.arguments_against}
          accentClass="text-[#ba0c2f]"
          barClass="bg-[#ba0c2f]"
        />
      </div>

      <SourceCountsFooter counts={snapshot.source_counts} />
    </section>
  );
}

function SourceCountsFooter({
  counts,
}: {
  counts: BlogArgumentMapSnapshot['source_counts'];
}): ReactNode {
  return (
    <div className="mt-6 border-t border-[#00205b]/10 pt-4">
      <p className="text-xs font-medium uppercase tracking-wide text-[#001433]/55">Kilder</p>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#001433]/80">
        {SOURCE_LABELS.map(({ key, label }) => (
          <li key={key}>
            <span>{label}: </span>
            <span className="font-semibold tabular-nums text-[#001433]">{counts[key]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}