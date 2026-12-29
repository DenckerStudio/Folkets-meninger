'use client';

import { AdminSakPollIndexTable } from '@/components/admin/admin-sak-poll-index-table';
import { AdminPollThresholdCandidatesPanel } from '@/components/admin/sak-poll/admin-poll-threshold-candidates-panel';
import { AdminSakPollTabs } from '@/components/admin/sak-poll/admin-sak-poll-tabs';
import { AdminSakTtsPreview } from '@/components/admin/sak-poll/admin-sak-tts-preview';
import {
  E2E_SAK_POLL_ISSUE_ID,
  e2eSakPollIndexRowsFixture,
  e2eThresholdCandidatesFixture,
} from '@/lib/admin/sak-poll/e2e-fixtures';

export function E2eModernization4aClient() {
  return (
    <div className="space-y-8 p-4" data-testid="modernization-4a-e2e">
      <section aria-labelledby="e2e-kandidater-heading" className="space-y-4">
        <h1 id="e2e-kandidater-heading" className="text-xl font-bold text-foreground">
          Sak-avstemninger — kandidater (E2E)
        </h1>
        <AdminSakPollTabs active="kandidater" />
        <AdminPollThresholdCandidatesPanel
          candidates={e2eThresholdCandidatesFixture()}
          pollDraftApiVariant="e2e-modernization-4a"
        />
      </section>
      <section
        aria-labelledby="e2e-saker-mobile-heading"
        className="space-y-4"
        data-testid="e2e-sak-poll-mobile-cards"
      >
        <h2 id="e2e-saker-mobile-heading" className="text-lg font-semibold text-foreground">
          Sak-liste (E2E mobil)
        </h2>
        <AdminSakPollIndexTable rows={e2eSakPollIndexRowsFixture()} />
      </section>
      <section aria-labelledby="e2e-sak-detail-heading" className="space-y-4">
        <h2 id="e2e-sak-detail-heading" className="text-lg font-semibold text-foreground">
          Sakdetalj (E2E)
        </h2>
        <AdminSakTtsPreview sakId={E2E_SAK_POLL_ISSUE_ID} ttsApiVariant="e2e-modernization-4a" />
      </section>
    </div>
  );
}