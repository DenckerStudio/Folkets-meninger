import {
  getSakPickerOption,
  listCitizenOpinions,
  listCitizenOpinionsByIssue,
  listSakPickerOptions,
} from '@/lib/opinions/service';
import type { Metadata } from 'next';
import { FolketsMeningerClient } from '@/components/opinions/folkets-meninger-client';
import { loadCachedPublicListingVisibility } from '@/lib/public-pages/cached-listing-visibility';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { GlossaryPublicScope } from '@/components/glossary/glossary-public-scope';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const visibility = await loadCachedPublicListingVisibility();
  const indexable = visibility.folketsMeninger;
  return buildPageMetadata({
    title: 'Folkets meninger',
    description:
      'Les og del meninger om Stortingssaker. Ett innlegg per bruker, med for- og imot-punkter.',
    canonicalPath: '/dashboard/folkets-meninger',
    robots: indexable ? undefined : { index: false, follow: true },
  });
}

type PageProps = {
  searchParams?: Promise<{ sak?: string | string[]; compose?: string | string[] }>;
};

export default async function FolketsMeningerPage({ searchParams }: PageProps) {
  const resolved = searchParams ? await searchParams : undefined;
  const sakParam = resolved?.sak;
  const issueId = typeof sakParam === 'string' && sakParam.trim() ? sakParam.trim() : null;
  const composeParam = resolved?.compose;
  const initialCompose = composeParam === '1' || composeParam === 'true';

  const [opinions, sakOptions] = await Promise.all([
    (issueId ? listCitizenOpinionsByIssue(issueId, 40, { strict: true }) : listCitizenOpinions(40, { strict: true })).catch(() => null),
    listSakPickerOptions(300),
  ]);

  let options = sakOptions;
  if (issueId && !options.some((option) => option.id === issueId)) {
    const scoped = await getSakPickerOption(issueId);
    if (scoped) options = [scoped, ...options];
  }

  return (
    <GlossaryPublicScope>
      <FolketsMeningerClient
        opinions={opinions ?? []}
        loadFailed={opinions === null}
        sakOptions={options}
        issueId={issueId}
        initialCompose={initialCompose}
      />
    </GlossaryPublicScope>
  );
}
