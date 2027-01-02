'use client';
import { SakContextualModule } from '@/components/sak/sak-contextual-module';
import { SaksbriefJumpNav } from '@/components/sak/saksbrief-jump-nav';
import { SakPageTabs } from '@/components/sak/sak-page-tabs';
import { buildSakNavigationLinks } from '@/lib/sak/sak-page-navigation';
import type { ContextModule } from '@/lib/sak/contextual-module';
import type { SakPageTabId } from '@/lib/sak/sak-page-tabs';

const hidden = new Set<SakPageTabId>(['konsekvens']);
export function ContextFixture({ module, scenario }: { module: ContextModule | null; scenario: string }) {
  return <main className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
    <h1 className="text-2xl font-semibold">Syntetisk sak – nettlesertest</h1>
    <SaksbriefJumpNav links={buildSakNavigationLinks({ sakPath: '/context-module-e2e?scenario='+encodeURIComponent(scenario), hasArguments: false, hasStemmekart: false, contextModuleExpiresAt: module?.expiresAtMs })} />
    <div id="saksbrief-sammendrag">Kort fortalt</div>
    {module ? <SakContextualModule module={module} /> : null}
    <div id="saksbrief-dokumenter"><SakPageTabs initialTab="oversikt" hiddenTabIds={hidden} oversikt={<p>Oversikt over saken</p>} argumenter={null} dokumenter={<p>Dokumenter</p>} stortinget={null} diskusjon={null} konsekvens={null}/></div>
  </main>;
}
