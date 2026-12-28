'use client';

import { OppfangetInteresseSignalerPanel } from '@/components/admin/oppfanget-interesse-signaler-panel';

const E2E_API = '/api/e2e/oppfanget/interesse-signaler';

export function AdminOppfangetInteresseE2eHarness() {
  return (
    <div className="space-y-4 p-6" data-testid="oppfanget-interesse-e2e-root">
      <OppfangetInteresseSignalerPanel apiPath={E2E_API} />
    </div>
  );
}