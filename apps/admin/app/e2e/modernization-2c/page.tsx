import { EditorialInsightClient } from '@/components/admin/editorial-insight/editorial-insight-client';
import { RedaksjonellKalenderClient } from '@/components/admin/redaksjonell-kalender/redaksjonell-kalender-client';
import { isEditorialInsight2cE2eMode } from '@/lib/admin/editorial-insight/e2e-mode';
import { E2E_CALENDAR_FIXTURE_ITEMS } from '@/lib/admin/redaksjonell-kalender/e2e-calendar-store';
import type { EditorialCalendarApiResponse } from '@/lib/admin/redaksjonell-kalender/types';

export const dynamic = 'force-dynamic';

const CALENDAR_INITIAL: EditorialCalendarApiResponse = {
  items: E2E_CALENDAR_FIXTURE_ITEMS,
  unscheduledItems: [],
  channels: {
    blogg: { state: 'ok' },
    nyhetsbrev: { state: 'not_configured', message: 'E2E' },
    some: { state: 'ok' },
  },
  fetchedAt: new Date().toISOString(),
};

export default function Modernization2cE2ePage() {
  if (!isEditorialInsight2cE2eMode()) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Denne siden er kun tilgjengelig når FM_ADMIN_MODERNIZATION_2C_E2E=1.
      </p>
    );
  }

  return (
    <div className="space-y-12 p-4" data-testid="modernization-2c-e2e">
      <section aria-labelledby="e2e-innsikt-heading">
        <h1 id="e2e-innsikt-heading" className="text-xl font-bold text-foreground">
          Innsikt (E2E)
        </h1>
        <EditorialInsightClient
          apiInsightPath="/api/e2e/modernization-2c/insight"
          apiQuickDraftPath="/api/e2e/modernization-2c/quick-draft"
        />
      </section>
      <section aria-labelledby="e2e-kalender-heading">
        <h2 id="e2e-kalender-heading" className="text-xl font-bold text-foreground">
          Redaksjonell kalender (E2E)
        </h2>
        <RedaksjonellKalenderClient
          initial={CALENDAR_INITIAL}
          calendarApi="/api/e2e/modernization-2c/calendar"
          rescheduleApi="/api/e2e/modernization-2c/calendar/reschedule"
        />
      </section>
    </div>
  );
}