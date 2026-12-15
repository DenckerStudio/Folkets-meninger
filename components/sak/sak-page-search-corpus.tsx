import { listCitizenOpinionsByIssue } from '@/lib/opinions/service';
import { loadSakArgumentsBundle } from '@/lib/sak/arguments/load-sak-arguments';
import { SakPageSearchHost } from '@/components/sak/sak-page-search-host';
import type { SakPageSearchCorpus } from '@/components/sak/sak-page-search';
import type { SakDocumentRef } from '@/lib/stortinget-documents';

export async function SakPageSearchCorpus({
  sakId,
  title,
  summary,
  documents,
  innstillingstekst,
}: {
  sakId: string;
  title: string;
  summary: string | null;
  documents: readonly Pick<SakDocumentRef, 'id' | 'title'>[];
  innstillingstekst: string | null | undefined;
}) {
  const [sakArguments, opinions] = await Promise.all([
    loadSakArgumentsBundle(sakId),
    listCitizenOpinionsByIssue(sakId, 80).catch(() => []),
  ]);

  const corpus: SakPageSearchCorpus = {
    title,
    summary,
    documents,
    opinions: opinions.map((opinion) => ({
      id: opinion.id,
      title: opinion.title,
      body: opinion.body,
    })),
    innstillingSnippet: innstillingstekst?.trim() ? innstillingstekst.trim() : null,
    argumentSnippets: [...sakArguments.for, ...sakArguments.mot].map((item) => ({
      id: item.id,
      text: item.text,
      side: item.side,
    })),
  };

  return <SakPageSearchHost corpus={corpus} />;
}