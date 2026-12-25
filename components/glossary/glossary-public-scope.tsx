import type { ReactNode } from 'react';
import { GlossaryPageScope } from '@/components/glossary/glossary-page-scope';
import { getActiveGlossaryTerms } from '@/lib/glossary/get-active-terms';

export async function GlossaryPublicScope({ children }: { children: ReactNode }) {
  const terms = await getActiveGlossaryTerms();
  return <GlossaryPageScope terms={terms}>{children}</GlossaryPageScope>;
}