'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type AdminResponsiveColumn<T> = {
  id: string;
  /** Kolonneoverskrift i desktop-tabell. */
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Lesbar etikett for mobilkort (sr-only foran cellen). */
  mobileLabel?: string;
  /** Skjul felt i mobilkort (f.eks. handlingskolonne rendres separat). */
  hideOnMobile?: boolean;
  /** Ekstra klasse på td/th. */
  className?: string;
  headerClassName?: string;
};

type AdminResponsiveDataTableProps<T> = {
  rows: T[];
  getRowKey: (row: T) => string;
  columns: AdminResponsiveColumn<T>[];
  emptyState?: ReactNode;
  /** Ekstra innhold nederst i mobilkort (handlinger). */
  renderMobileCardFooter?: (row: T) => ReactNode;
  className?: string;
  'data-testid'?: string;
};

export function AdminResponsiveDataTable<T>({
  rows,
  getRowKey,
  columns,
  emptyState = null,
  renderMobileCardFooter,
  className,
  'data-testid': testId,
}: AdminResponsiveDataTableProps<T>) {
  if (rows.length === 0) {
    return emptyState ? <div data-testid={testId}>{emptyState}</div> : null;
  }

  const mobileColumns = columns.filter((col) => !col.hideOnMobile);

  return (
    <div className={className} data-testid={testId}>
      <ul
        className="divide-y divide-border rounded-xl border border-border md:hidden"
        data-testid={testId ? `${testId}-cards` : undefined}
      >
        {rows.map((row) => (
          <li key={getRowKey(row)} className="space-y-2 bg-card p-4">
            {mobileColumns.map((col) => {
              const content = col.cell(row);
              if (content == null || content === false) return null;
              return (
                <div
                  key={col.id}
                  className={cn('flex flex-wrap items-baseline justify-between gap-2 text-sm', col.className)}
                >
                  {col.mobileLabel ? (
                    <span className="shrink-0 text-xs font-medium text-muted-foreground">
                      {col.mobileLabel}
                    </span>
                  ) : null}
                  <span className="min-w-0 flex-1 text-foreground">{content}</span>
                </div>
              );
            })}
            {renderMobileCardFooter ? (
              <div className="border-t border-border pt-3">{renderMobileCardFooter(row)}</div>
            ) : null}
          </li>
        ))}
      </ul>

      <div
        className="hidden overflow-x-auto rounded-xl border border-border md:block"
        data-testid={testId ? `${testId}-table` : undefined}
      >
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left">
              {columns.map((col) => (
                <th
                  key={col.id}
                  scope="col"
                  className={cn('px-4 py-2.5 font-medium text-muted-foreground', col.headerClassName)}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={getRowKey(row)} className="border-b border-border bg-card last:border-0">
                {columns.map((col) => (
                  <td key={col.id} className={cn('px-4 py-2.5 align-middle', col.className)}>
                    {col.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}