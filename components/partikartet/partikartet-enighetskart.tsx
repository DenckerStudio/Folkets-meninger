'use client';

import { useMemo, useState } from 'react';
import { PartyLogo } from '@/components/politikere/party-logo';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { canonicalPairKey, type PartyPairCell } from '@/lib/partikartet/party-pair-agreement';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';
import { cn } from '@/lib/utils';
import { validPartikartetPairStats } from '@/lib/partikartet/read-state';
import { Select } from '@/components/ui/select';

type PartikartetEnighetskartProps = {
  partyIds: string[];
  matrix: Record<string, PartyPairCell>;
  selectedA: string | null;
  selectedB: string | null;
  onSelectPair: (a: string, b: string) => void;
};

function cellFor(
  matrix: Record<string, PartyPairCell>,
  a: string,
  b: string,
): PartyPairCell | null {
  if (a === b) return null;
  const cell = matrix[canonicalPairKey(a, b)];
  return validPartikartetPairStats(cell) ? cell : null;
}

function heatClass(percent: number | null | undefined): string {
  if (percent == null) return 'bg-muted text-muted-foreground';
  if (percent >= 80) return 'bg-brand/25 text-foreground';
  if (percent >= 60) return 'bg-brand/15 text-foreground';
  if (percent >= 40) return 'bg-brand/10 text-foreground';
  return 'bg-brand/5 text-foreground';
}

export function PartikartetEnighetskart({
  partyIds,
  matrix,
  selectedA,
  selectedB,
  onSelectPair,
}: PartikartetEnighetskartProps) {
  const selectedPairValid = Boolean(selectedA && selectedB && selectedA !== selectedB && partyIds.includes(selectedA) && partyIds.includes(selectedB));
  const selectedPairKey = selectedPairValid ? JSON.stringify([selectedA,selectedB]) : null;
  const [draft,setDraft] = useState({
    key:selectedPairKey,
    a:selectedPairValid && selectedA ? selectedA : partyIds[0] ?? '',
    b:selectedPairValid && selectedB ? selectedB : partyIds[1] ?? '',
  });
  // Adjust the local draft only when the externally selected pair changes.
  // The guarded render-time adjustment prevents an intermediate stale chooser.
  if (draft.key !== selectedPairKey) {
    setDraft({
      key:selectedPairKey,
      a:selectedPairValid && selectedA ? selectedA : draft.a,
      b:selectedPairValid && selectedB ? selectedB : draft.b,
    });
  }
  const mobileA = partyIds.includes(draft.a) ? draft.a : partyIds[0] ?? '';
  const mobileB = partyIds.includes(draft.b) ? draft.b : partyIds.find(id => id !== mobileA) ?? '';

  const mobileCell = useMemo(
    () => cellFor(matrix, mobileA, mobileB),
    [matrix, mobileA, mobileB],
  );

  const partyLabel = (id: string) => PARTY_LABELS[id] ?? id;

  return (
    <MatrixCard>
      <p className="px-2 pb-3 text-xs text-muted-foreground">Trykk på et partipar for å se kildegrunnlag. Sterkere farge viser høyere enighet; prosent og antall felles voteringer vises også i tekst.</p>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[640px] border-collapse text-sm" data-testid="partikartet-matrix">
          <thead>
            <tr>
              <th className="p-2 text-left font-medium text-muted-foreground">Parti</th>
              {partyIds.map((col) => (
                <th key={col} scope="col" className="p-1 text-center font-medium">
                  <span className="sr-only">{partyLabel(col)}</span>
                  <PartyLogo
                    partyName={partyLabel(col)}
                    decorative
                    className="mx-auto h-7 w-7"
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {partyIds.map((row) => (
              <tr key={row}>
                <th scope="row" className="p-2 text-left font-medium">
                  <span className="flex items-center gap-2">
                    <PartyLogo partyName={partyLabel(row)} decorative className="h-6 w-6" />
                    <span className="hidden lg:inline">{partyLabel(row)}</span>
                    <span className="lg:hidden"><span aria-hidden="true">{row}</span><span className="sr-only">{partyLabel(row)}</span></span>
                  </span>
                </th>
                {partyIds.map((col) => {
                  if (row === col) {
                    return (
                      <td key={col} className="p-1">
                        <div className="flex min-h-11 items-center justify-center rounded-md bg-muted/60 text-muted-foreground">
                          —
                        </div>
                      </td>
                    );
                  }
                  const cell = cellFor(matrix, row, col);
                  const isSelected =
                    (selectedA === row && selectedB === col) ||
                    (selectedA === col && selectedB === row);
                  return (
                    <td key={col} className="p-1">
                      <button
                        type="button"
                        className={cn(
                          'flex min-h-11 w-full min-w-11 flex-col items-center justify-center rounded-md text-xs font-medium motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          heatClass(cell?.agreementPercent),
                          isSelected && 'ring-2 ring-brand ring-offset-2 ring-offset-card',
                        )}
                        onClick={() => onSelectPair(row, col)}
                        aria-pressed={isSelected}
                        aria-label={`${partyLabel(row)} og ${partyLabel(col)}: ${
                          cell?.agreementPercent != null
                            ? `${cell.agreementPercent} prosent enighet, ${cell.agree} av ${cell.comparable} felles voteringer`
                            : cell ? `for få voteringer, ${cell.comparable} felles voteringer` : 'tall ikke tilgjengelige'
                        }`}
                      >
                        {cell?.agreementPercent != null ? (
                          <>
                            <span>{cell.agreementPercent}%</span>
                            <span className="text-[10px] font-normal text-muted-foreground">
                              {cell.agree}/{cell.comparable}
                            </span>
                          </>
                        ) : (
                          <span className="text-muted-foreground">{cell ? `${cell.comparable} · for få` : '–'}</span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-4 md:hidden" data-testid="partikartet-matrix-mobile">
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-sm">
            <span className="text-muted-foreground">Parti 1</span>
            <Select
              value={mobileA}
              onChange={(event) => setDraft({...draft,a:event.target.value})}
            >
              {partyIds.map((id) => (
                <option key={id} value={id}>
                  {partyLabel(id)}
                </option>
              ))}
            </Select>
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-muted-foreground">Parti 2</span>
            <Select
              value={mobileB}
              onChange={(event) => setDraft({...draft,b:event.target.value})}
            >
              {partyIds.map((id) => (
                <option key={id} value={id}>
                  {partyLabel(id)}
                </option>
              ))}
            </Select>
          </label>
        </div>
        <SurfaceCard className="p-4 text-center">
          {!mobileA || !mobileB || mobileA === mobileB ? (
            <p className="text-sm text-muted-foreground">Velg to ulike partier.</p>
          ) : (
            <>
              <p className="text-3xl font-semibold tabular-nums">
                {mobileCell?.agreementPercent != null
                  ? `${mobileCell.agreementPercent}%`
                  : '–'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {mobileCell?.agreementPercent != null
                  ? `Enighet i ${mobileCell.agree} av ${mobileCell.comparable} felles voteringer`
                  : mobileCell ? `For få felles voteringer (${mobileCell.comparable})` : 'Sammenligningstall ikke tilgjengelige'}
              </p>
              {mobileCell?.agreementPercent != null ? (
                <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${mobileCell.agreementPercent}%` }} />
                </div>
              ) : null}
              <button
                type="button"
                className="mt-4 min-h-11 w-full rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => onSelectPair(mobileA, mobileB)}
              >
                Se detaljer
              </button>
            </>
          )}
        </SurfaceCard>
      </div>
    </MatrixCard>
  );
}

function MatrixCard({ children }: { children: React.ReactNode }) {
  return <SurfaceCard className="p-2 sm:p-4">{children}</SurfaceCard>;
}