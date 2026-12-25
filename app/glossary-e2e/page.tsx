import { notFound } from 'next/navigation';
import { GlossaryPageScope } from '@/components/glossary/glossary-page-scope';
import { GlossaryRichText } from '@/components/glossary/glossary-rich-text';
import { GLOSSARY_E2E_FIXTURE_TERMS } from '@/lib/glossary/e2e-fixture';

export const dynamic = 'force-dynamic';

export default function GlossaryE2eFixturePage() {
  if (process.env.FM_GLOSSARY_E2E_PAGE !== '1') {
    notFound();
  }

  const sample =
    'Første E2eBegrepsord i teksten. Senere kommer e2ebegrepsord igjen uten ny markering.';

  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <GlossaryPageScope terms={GLOSSARY_E2E_FIXTURE_TERMS}>
        <h1 className="text-xl font-semibold text-foreground">Begrepsverktøytips (e2e)</h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground" data-testid="glossary-e2e-body">
          <GlossaryRichText text={sample} />
        </p>
      </GlossaryPageScope>
    </main>
  );
}