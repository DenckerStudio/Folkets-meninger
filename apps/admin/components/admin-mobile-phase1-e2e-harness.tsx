'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AdminAppShell } from '@/admin-components/admin-app-shell';
import AdminEmbeddingsClient from '../app/dashboard/admin/data/embeddings/admin-embeddings-client';
import AdminKilderClient from '../app/dashboard/admin/data/kilder/admin-kilder-client';
import { AboutBlogPendingPanel } from '@/components/admin/about-blog-pending-panel';
import { IssueContentDraftReview } from '@/components/admin/issue-content-draft-review';
import { IssueTranslationReview } from '@/components/admin/issue-translation-review';
import { AdminHindsightPanel } from '@/components/admin/ops-tools/admin-hindsight-panel';
import {
  e2eEmbeddingCoverage,
  e2eKildeOverview,
} from '@/lib/admin/mobile-phase1/e2e-fixtures';
import { routes } from '@/lib/routes';

const E2E_API = '/api/e2e/mobile-phase1';
const ABOUT_PUBLIC_HREF = `${routes.blogg}/tema/om-folkets-meninger`;

function AdminMobilePhase1E2eHarnessInner() {
  const searchParams = useSearchParams();
  const panel = searchParams.get('panel')?.trim() ?? 'tables';

  return (
    <AdminAppShell cmsLink={null} navBadgeCounts={{ godkjenning_pending: 1 }}>
      <div className="space-y-10" data-testid="admin-mobile-phase1-e2e">
        {panel === 'tables' ? (
          <>
            <section data-testid="admin-mobile-phase1-kilder">
              <AdminKilderClient initialData={e2eKildeOverview} />
            </section>

            <section data-testid="admin-mobile-phase1-embeddings">
              <AdminEmbeddingsClient initialData={e2eEmbeddingCoverage} />
            </section>

            <section data-testid="admin-mobile-phase1-hindsight">
              <Suspense fallback={<p className="text-sm text-muted-foreground">Laster Hindsight …</p>}>
                <AdminHindsightPanel apiBase={`${E2E_API}/hindsight`} />
              </Suspense>
            </section>
          </>
        ) : null}

        {panel === 'sak' ? (
          <section data-testid="admin-mobile-phase1-godkjenning">
            <IssueContentDraftReview apiBase={`${E2E_API}/issue-content-drafts`} />
          </section>
        ) : null}

        {panel === 'oversettelser' ? (
          <section data-testid="admin-mobile-phase1-godkjenning">
            <IssueTranslationReview apiBase={`${E2E_API}/issue-translations`} />
          </section>
        ) : null}

        {panel === 'om-fm' ? (
          <section data-testid="admin-mobile-phase1-godkjenning">
            <AboutBlogPendingPanel
              publicCategoryHref={ABOUT_PUBLIC_HREF}
              apiBase={`${E2E_API}/about-pending`}
              skipConfirm
            />
          </section>
        ) : null}
      </div>
    </AdminAppShell>
  );
}

export function AdminMobilePhase1E2eHarness() {
  return (
    <Suspense fallback={<p className="p-4 text-sm text-muted-foreground">Laster E2E …</p>}>
      <AdminMobilePhase1E2eHarnessInner />
    </Suspense>
  );
}