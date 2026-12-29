'use client';

import { ResearchLayoutShell } from '@/components/admin/research-layout-shell';
import type { ResearchLayoutTab } from '@/lib/admin/research/hub-tab';

const PANEL_COPY: Record<ResearchLayoutTab, { title: string; testId: string }> = {
  sakssok: { title: 'Sakssøk (E2E)', testId: 'research-e2e-sakssok-only' },
  temaer: { title: 'Temaer (E2E)', testId: 'research-e2e-temaer-only' },
  oppfanget: { title: 'Oppfanget (E2E)', testId: 'research-e2e-oppfanget-only' },
  debatt: { title: 'Debattutkast (E2E)', testId: 'research-e2e-debatt-only' },
  'ai-minne': { title: 'AI-minne (E2E)', testId: 'research-e2e-ai-minne-only' },
  argumentkart: { title: 'Argumentkart (E2E)', testId: 'research-e2e-argumentkart-only' },
};

export function AdminResearchTabsE2eHarness({ active }: { active: ResearchLayoutTab }) {
  const panel = PANEL_COPY[active];

  return (
    <ResearchLayoutShell active={active}>
      <div
        className="rounded-xl border border-border bg-card p-6"
        data-testid={panel.testId}
      >
        <h2 className="text-lg font-semibold">{panel.title}</h2>
        <p className="text-muted-foreground mt-2 text-sm">
          Kun innhold for fanen «{active}» — ingen andre Research-paneler skal vises.
        </p>
      </div>
    </ResearchLayoutShell>
  );
}