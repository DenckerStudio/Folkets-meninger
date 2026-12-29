import { ResearchSakssokClient } from '@/components/admin/research-sakssok-client';
import { isSakssokE2eMode } from '@/lib/admin/research/sakssok/e2e-mode';
import { buildDefaultSubSearches } from '@/lib/admin/research/sakssok/sub-searches';
import {
  sakssokE2eDossier,
  sakssokE2eFactReceipt,
  SAKSSOK_E2E_PROBLEM,
} from '@/lib/admin/research/sakssok/e2e-fixture';

export const dynamic = 'force-dynamic';

export default function SakssokE2ePage() {
  if (!isSakssokE2eMode()) {
    return <p data-testid="sakssok-e2e-disabled">E2E er deaktivert i produksjon.</p>;
  }

  return (
    <ResearchSakssokClient
      initialRows={[
        {
          id: 'e2e-sakssok-dossier',
          problem_statement: SAKSSOK_E2E_PROBLEM,
          status: 'done',
          progress: { phase: 'ferdig' },
          sub_searches: buildDefaultSubSearches(SAKSSOK_E2E_PROBLEM),
          dossier: sakssokE2eDossier,
          fact_receipt: sakssokE2eFactReceipt,
          error: null,
          blog_draft_slug: null,
          poll_draft_id: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]}
      feedStatus={[
        {
          kilde: 'Statens vegvesen',
          omrade: 'Bil og transport',
          kildetype: 'etat',
          status: 'ok',
          feilmelding: null,
        },
      ]}
      fagmedierMissing={false}
    />
  );
}