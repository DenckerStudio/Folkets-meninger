'use client';

import { useSearchParams } from 'next/navigation';
import type { PartikartetFilterOptions } from '@/lib/partikartet/types';
import { periodLabelNb, type PartikartetPeriod } from '@/lib/partikartet/filters';
import { Select } from '@/components/ui/select';

type PartikartetFiltersBarProps = {
  filterOptions: PartikartetFilterOptions | undefined;
  disabled?: boolean;
  onChange: (patch: Record<string, string | null>) => void;
};

const PERIOD_VALUES: PartikartetPeriod[] = ['current_session', 'last_12_months', 'all'];

export function PartikartetFiltersBar({
  filterOptions,
  disabled,
  onChange,
}: PartikartetFiltersBarProps) {
  const searchParams = useSearchParams();
  const period = (searchParams.get('period') as PartikartetPeriod) || 'current_session';
  const committee = searchParams.get('committee') ?? '';
  const topic = searchParams.get('topic') ?? '';

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="grid gap-1.5 text-sm">
        <span className="text-muted-foreground">Tidsrom</span>
        <Select
          disabled={disabled}
          value={period}
          onChange={(event) => {
            const value = event.target.value as PartikartetPeriod;
            onChange({
              period: value,
              session: value === 'current_session' ? searchParams.get('session') : null,
            });
          }}
        >
          {PERIOD_VALUES.map((value) => (
            <option key={value} value={value}>
              {periodLabelNb(value)}
            </option>
          ))}
        </Select>
      </label>

      <label className="grid gap-1.5 text-sm">
        <span className="text-muted-foreground">Komité</span>
        <Select
          disabled={disabled}
          value={committee || '_all'}
          onChange={(event) => {
            const value = event.target.value;
            onChange({ committee: value === '_all' ? null : value });
          }}
        >
          <option value="_all">Alle komiteer</option>
          {(filterOptions?.committees ?? []).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
      </label>

      <label className="grid gap-1.5 text-sm">
        <span className="text-muted-foreground">Tema (hovedemne)</span>
        <Select
          disabled={disabled}
          value={topic || '_all'}
          onChange={(event) => {
            const value = event.target.value;
            onChange({ topic: value === '_all' ? null : value });
          }}
        >
          <option value="_all">Alle tema</option>
          {(filterOptions?.topics ?? []).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
      </label>
    </div>
  );
}