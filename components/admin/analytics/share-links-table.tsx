import type { AdminAnalyticsOverview } from '@/lib/admin/analytics/overview';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { shareTargetKindLabel } from '@/lib/admin/analytics/share-target-labels';

type ShareLinksTableProps = {
  links: AdminAnalyticsOverview['links'];
  periodDays?: AdminStatsPeriodDays;
};

function formatTarget(link: AdminAnalyticsOverview['links'][number]): string {
  const kind = shareTargetKindLabel(link.targetKind);
  return `${kind} · ${link.targetId}`;
}

function formatClicks(clicks: number): string {
  return clicks.toLocaleString('nb-NO');
}

export function ShareLinksTable({ links, periodDays }: ShareLinksTableProps) {
  if (links.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Ingen delingslenker ennå.
      </p>
    );
  }

  const periodCaption =
    periodDays !== undefined
      ? `Klikk telles i valgt periode (${periodDays} dager).`
      : undefined;

  return (
    <div className="min-w-0">
      {periodCaption ? (
        <p className="mb-2 text-xs text-muted-foreground">{periodCaption}</p>
      ) : null}
      <ul className="divide-y divide-border rounded-xl border border-border sm:hidden">
        {links.map((link) => {
          const target = formatTarget(link);
          return (
            <li key={link.id} className="space-y-1 px-3 py-3">
              <div className="flex min-h-11 items-start justify-between gap-3">
                <p
                  className="min-w-0 flex-1 truncate font-mono text-xs text-foreground"
                  title={link.code}
                >
                  {link.code}
                </p>
                <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                  {formatClicks(link.clicks)}
                  <span className="sr-only"> klikk</span>
                </p>
              </div>
              <p className="truncate text-xs text-muted-foreground" title={target}>
                {target}
              </p>
              <p className="truncate text-xs text-muted-foreground" title={link.creatorEmail}>
                {link.creatorEmail}
              </p>
            </li>
          );
        })}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl border border-border sm:block">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left">
              <th scope="col" className="px-4 py-2.5 font-medium text-muted-foreground">
                Kode
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium text-muted-foreground">
                Mål
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium text-muted-foreground">
                Opprettet av
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium text-muted-foreground">
                Klikk
              </th>
            </tr>
          </thead>
          <tbody>
            {links.map((link) => (
              <tr key={link.id} className="border-b border-border last:border-0">
                <td className="px-4 py-2.5 font-mono text-xs text-foreground">{link.code}</td>
                <td className="max-w-[16rem] truncate px-4 py-2.5 text-foreground" title={formatTarget(link)}>
                  {formatTarget(link)}
                </td>
                <td className="max-w-[12rem] truncate px-4 py-2.5 text-foreground" title={link.creatorEmail}>
                  {link.creatorEmail}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-foreground">
                  {formatClicks(link.clicks)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}