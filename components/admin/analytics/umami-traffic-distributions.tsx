import type { UmamiAdminDashboardData } from '@/lib/admin/analytics/umami-admin-client.shared';
import { ResponsiveRankedTable } from '@/components/admin/analytics/responsive-ranked-table';

type UmamiTrafficDistributionsProps = {
  data: UmamiAdminDashboardData;
};

export function UmamiTrafficDistributions({ data }: UmamiTrafficDistributionsProps) {
  const tables: Array<{
    title: string;
    nameLabel: string;
    rows: Array<{ id: string; name: string; value: number }>;
    nameMono?: boolean;
  }> = [
    {
      title: 'Toppsider (Umami)',
      nameLabel: 'Sti',
      rows: data.topPages.map((row) => ({ id: row.path, name: row.path, value: row.views })),
    },
    {
      title: 'Kilder (Umami)',
      nameLabel: 'Kilde',
      nameMono: false,
      rows: data.topSources.map((row) => ({ id: row.source, name: row.source, value: row.views })),
    },
    {
      title: 'Inngangssider',
      nameLabel: 'Sti',
      rows: data.entryPages.map((row) => ({ id: row.label, name: row.label, value: row.views })),
    },
    {
      title: 'Utgangssider',
      nameLabel: 'Sti',
      rows: data.exitPages.map((row) => ({ id: row.label, name: row.label, value: row.views })),
    },
    {
      title: 'Enheter',
      nameLabel: 'Enhet',
      nameMono: false,
      rows: data.devices.map((row) => ({ id: row.label, name: row.label, value: row.views })),
    },
    {
      title: 'Nettlesere',
      nameLabel: 'Nettleser',
      nameMono: false,
      rows: data.browsers.map((row) => ({ id: row.label, name: row.label, value: row.views })),
    },
    {
      title: 'Land',
      nameLabel: 'Land',
      nameMono: false,
      rows: data.countries.map((row) => ({ id: row.label, name: row.label, value: row.views })),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Umami-fordeling</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Rangerte lister fra anonym trafikk — supplerer førsteparts tall under.
        </p>
      </div>
      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        {tables.map((table) => (
          <ResponsiveRankedTable
            key={table.title}
            title={table.title}
            nameLabel={table.nameLabel}
            valueLabel="Visninger"
            nameMono={table.nameMono}
            rows={table.rows}
          />
        ))}
      </div>
    </div>
  );
}