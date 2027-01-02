'use client';

import { useId, useState } from 'react';
import { PollBallotDistributionBarDisplay } from '@/components/polls/poll-ballot-distribution-bar';
import type { PublicCountyChartRow } from '@/lib/polls/county-result-chart';

export function PollCountyResultsChart({ rows }: { rows: PublicCountyChartRow[] }) {
  const id = useId();
  const [selected, setSelected] = useState('all');
  const visible = selected === 'all' ? rows : rows.filter(row => row.code === selected);
  const shown = visible.length ? visible : rows;
  return <div className="space-y-4">
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">Vis fylke</label>
      <select id={id} value={visible.length ? selected : 'all'} onChange={event => setSelected(event.target.value)}
        className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-xs">
        <option value="all">Alle tilgjengelige fylker</option>
        {rows.map(row => <option key={row.code} value={row.code}>{row.name}</option>)}
      </select>
    </div>
    <ul className="grid min-w-0 gap-3 sm:grid-cols-2" aria-label="Fylkesfordeling">
      {shown.map(row => <li key={row.code} className="min-w-0 rounded-xl border border-border p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-medium">{row.name}</h3>
          <span className="text-xs text-muted-foreground">{row.totals.total} stemmer</span>
        </div>
        <PollBallotDistributionBarDisplay className="mt-3" totals={row.totals} votingOpen={false} hasVoted={false} />
      </li>)}
    </ul>
  </div>;
}
