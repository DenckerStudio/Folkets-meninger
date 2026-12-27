import { channelBucketLabel } from '@/lib/admin/analytics/channel-labels';
import { AnalyticsCollectionDisabled } from '@/components/admin/analytics/analytics-collection-disabled';
import { ResponsiveRankedTable } from '@/components/admin/analytics/responsive-ranked-table';

type PathRow = { path: string; views: number };
type ChannelRow = { bucket: string; views: number };

type TrafficTableProps = {
  topPaths: PathRow[];
  channels: ChannelRow[];
  collectionEnabled: boolean;
  /** Når satt vises ikke egen «slått av»-boks (panelet eier varselet). */
  suppressDisabledNotice?: boolean;
};

export function TrafficTable({
  topPaths,
  channels,
  collectionEnabled,
  suppressDisabledNotice = false,
}: TrafficTableProps) {
  if (!collectionEnabled) {
    if (suppressDisabledNotice) {
      return null;
    }
    return <AnalyticsCollectionDisabled />;
  }

  if (topPaths.length === 0 && channels.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Ingen trafikk ennå.
      </p>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <p className="text-sm text-muted-foreground">Tallene er filtrert for kjente crawlere.</p>
      {topPaths.length > 0 ? (
        <ResponsiveRankedTable
          title="Topp stier"
          nameLabel="Sti"
          valueLabel="Visninger"
          rows={topPaths.map((row) => ({
            id: row.path,
            name: row.path,
            value: row.views,
          }))}
          emptyMessage="Ingen stier i perioden."
        />
      ) : null}

      {channels.length > 0 ? (
        <ResponsiveRankedTable
          title="Kanaler"
          nameLabel="Kanal"
          valueLabel="Visninger"
          nameMono={false}
          rows={channels.map((row) => ({
            id: row.bucket,
            name: channelBucketLabel(row.bucket),
            value: row.views,
          }))}
          emptyMessage="Ingen kanaler i perioden."
        />
      ) : null}
    </div>
  );
}