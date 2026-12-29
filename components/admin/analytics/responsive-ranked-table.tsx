import { cn } from '@/lib/utils';

export type RankedRow = {
  id: string;
  name: string;
  value: number;
};

type ResponsiveRankedTableProps = {
  title: string;
  nameLabel: string;
  valueLabel: string;
  rows: RankedRow[];
  nameMono?: boolean;
  emptyMessage?: string;
};

function formatValue(value: number): string {
  return value.toLocaleString('nb-NO');
}

export function ResponsiveRankedTable({
  title,
  nameLabel,
  valueLabel,
  rows,
  nameMono = true,
  emptyMessage,
}: ResponsiveRankedTableProps) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {emptyMessage ?? `Ingen data for ${title.toLowerCase()} i perioden.`}
      </p>
    );
  }

  return (
    <div className="min-w-0 max-w-full">
      <h3 className="mb-3 text-sm font-semibold text-foreground">{title}</h3>

      <ul className="min-w-0 max-w-full divide-y divide-border rounded-xl border border-border md:hidden">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex min-h-11 min-w-0 items-center justify-between gap-3 px-3 py-2.5"
          >
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-sm text-foreground',
                nameMono && 'font-mono text-xs',
              )}
              title={row.name}
            >
              <span className="sr-only">{nameLabel}: </span>
              {row.name}
            </span>
            <span className="shrink-0 text-sm font-medium tabular-nums text-foreground">
              <span className="sr-only">{valueLabel}: </span>
              {formatValue(row.value)}
            </span>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left">
              <th scope="col" className="px-4 py-2.5 font-medium text-muted-foreground">
                {nameLabel}
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium text-muted-foreground">
                {valueLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-border last:border-0">
                <td
                  className={cn(
                    'max-w-[28rem] truncate px-4 py-2.5 text-foreground',
                    nameMono ? 'font-mono text-xs sm:text-sm' : 'text-sm',
                  )}
                  title={row.name}
                >
                  {row.name}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-foreground">
                  {formatValue(row.value)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}