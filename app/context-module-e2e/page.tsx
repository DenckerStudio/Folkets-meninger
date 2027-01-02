import { notFound } from 'next/navigation';
import { confirmContextModule } from '@/lib/sak/contextual-module';
import { contextFixture, fixtureCheckedAt, FIXTURE_NOW } from '@/lib/sak/contextual-module-fixture';
import { ContextFixture } from './fixture';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function ContextModuleE2e({ searchParams }: { searchParams: Promise<{ scenario?: string }> }) {
  if (process.env.FM_CONTEXT_MODULE_E2E_PAGE !== '1') notFound();
  const scenario = (await searchParams).scenario ?? 'eligible';
  const input = contextFixture(scenario);
  const contextual = confirmContextModule(input, input.detail, fixtureCheckedAt(scenario), FIXTURE_NOW);
  return <ContextFixture module={contextual} scenario={scenario} />;
}
