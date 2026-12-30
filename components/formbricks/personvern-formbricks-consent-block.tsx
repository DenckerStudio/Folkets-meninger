'use client';

import { FormbricksConsentControls } from '@/components/formbricks/formbricks-consent-controls';
import { isFormbricksConsentAndPhase1UiEnabled } from '@/lib/formbricks/flags';

export function PersonvernFormbricksConsentBlock() {
  if (!isFormbricksConsentAndPhase1UiEnabled()) return null;

  return (
    <div
      id="tilbakemeldingsundersokelser"
      className="mt-4 rounded-xl border border-border bg-muted/30 p-4"
      data-testid="personvern-formbricks-consent"
    >
      <p className="text-sm font-medium text-foreground">Ditt valg om tilbakemeldingsundersøkelser</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Gjelder også når du ikke er innlogget. Valget lagres i nettleseren på denne enheten.
      </p>
      <FormbricksConsentControls className="mt-3" />
    </div>
  );
}