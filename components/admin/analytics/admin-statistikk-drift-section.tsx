'use client';

import { AdminStatistikkVerktoyPanel } from '@/components/admin/analytics/admin-statistikk-verktoy-panel';
import { AdminN8nDriftStrip } from '@/components/admin/system-health/admin-n8n-drift-strip';
import type {
  AdminAnalyticsEmbedToolConfig,
  AdminAnalyticsEmbedToolId,
} from '@/lib/admin/analytics/admin-analytics-embed-tools';
import type { AdminOpsToolConfig, AdminOpsToolId } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { ADMIN_STATISTIKK_DRIFT_SECTION_ID } from '@/lib/admin/analytics/statistikk-tabs';

type Props = {
  analyticsEmbedTools: AdminAnalyticsEmbedToolConfig[];
  opsEmbedTools: AdminOpsToolConfig[];
  initialAnalyticsEmbedTabId: AdminAnalyticsEmbedToolId | null;
  initialOpsEmbedTabId: AdminOpsToolId | null;
};

export function AdminStatistikkDriftSection({
  analyticsEmbedTools,
  opsEmbedTools,
  initialAnalyticsEmbedTabId,
  initialOpsEmbedTabId,
}: Props) {
  return (
    <section
      id={ADMIN_STATISTIKK_DRIFT_SECTION_ID}
      aria-labelledby={`${ADMIN_STATISTIKK_DRIFT_SECTION_ID}-heading`}
      className="scroll-mt-24 space-y-4 rounded-xl border border-dashed border-border bg-muted/10 p-4 sm:p-6"
    >
      <div>
        <h2
          id={`${ADMIN_STATISTIKK_DRIFT_SECTION_ID}-heading`}
          className="text-base font-semibold text-foreground"
        >
          Drift og innebygde verktøy
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Uptime Kuma, n8n, Beszel, Dozzle og iframe-verktøy flyttes til siden «Drift og helse» i en
          senere oppdatering. Til da finnes de her.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Se{' '}
          <code className="rounded bg-muted px-1 font-mono text-[11px]">
            docs/agents/fm-admin-statistikk-drift-migration.md
          </code>{' '}
          for flytteplan.
        </p>
      </div>
      <AdminN8nDriftStrip />
      <AdminStatistikkVerktoyPanel
        analyticsTools={analyticsEmbedTools}
        opsTools={opsEmbedTools}
        initialAnalyticsId={initialAnalyticsEmbedTabId}
        initialOpsId={initialOpsEmbedTabId}
      />
    </section>
  );
}