'use client';

import { useMemo } from 'react';
import { Accordion } from '@/components/admin/motion/accordion';
import { ResearchInView } from '@/components/admin/motion/in-view';
import { cn } from '@/lib/utils';

export type SakssokFeedStatusRow = {
  kilde: string;
  omrade: string;
  kildetype: string;
  status: string;
  feilmelding: string | null;
};

type Props = {
  rows: SakssokFeedStatusRow[];
  tableMissing: boolean;
};

function statusLabel(status: string): string {
  if (status === 'ok') return 'OK';
  if (status === 'error' || status === 'feil') return 'Feil';
  return status;
}

function kildetypeLabel(type: string): string {
  const t = type.trim().toLowerCase();
  if (t === 'fagmedium') return 'Fagmedium';
  if (t === 'etat') return 'Etat';
  if (t === 'nyhetskilde') return 'Nyhetskilde';
  return type;
}

export function SakssokSourceOverview({ rows, tableMissing }: Props) {
  const grouped = useMemo(() => {
    const map = new Map<string, SakssokFeedStatusRow[]>();
    for (const row of rows) {
      const key = row.omrade.trim() || 'Annet';
      const list = map.get(key) ?? [];
      list.push(row);
      map.set(key, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'nb'));
  }, [rows]);

  const okCount = rows.filter((r) => r.status === 'ok').length;

  const content =
    tableMissing ? (
      <p className="text-muted-foreground text-sm">
        n8n må opprette kildetabellen før denne oversikten fylles.
      </p>
    ) : rows.length === 0 ? (
      <p className="text-muted-foreground text-sm">Ingen kilder registrert ennå.</p>
    ) : (
      <div className="space-y-4">
        {grouped.map(([omrade, list]) => (
          <div key={omrade}>
            <p className="text-muted-foreground mb-2 text-xs font-medium uppercase tracking-wide">
              {omrade}
            </p>
            <ul className="space-y-2">
              {list.map((row) => (
                <li
                  key={`${row.kilde}-${row.omrade}`}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-card px-3 py-2 text-sm"
                  data-testid="sakssok-feed-health"
                >
                  <span className="font-medium text-foreground">{row.kilde}</span>
                  <span className="text-muted-foreground text-xs">
                    {kildetypeLabel(row.kildetype)}
                  </span>
                  <span
                    className={cn(
                      'ml-auto rounded-full px-2 py-0.5 text-xs font-medium',
                      row.status === 'ok'
                        ? 'bg-brand/10 text-brand'
                        : 'bg-destructive/10 text-destructive',
                    )}
                  >
                    {statusLabel(row.status)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );

  return (
    <ResearchInView once>
      <div data-testid="sakssok-source-overview" className="scroll-mt-4">
        <Accordion
          type="single"
          collapsible
          items={[
            {
              id: 'sources',
              title: 'Kilder i sakssøk',
              meta: tableMissing ? undefined : `${okCount}/${rows.length} OK`,
              content,
            },
          ]}
          className="border-dashed"
        />
      </div>
    </ResearchInView>
  );
}