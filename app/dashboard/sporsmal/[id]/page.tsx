import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { STORTINGET_ACTIVE_SESSION_ID } from '@/lib/stortinget-config';
import {
  findSporsmalById,
  getSporsmalDetailHeading,
  sporsmalTypeLabel,
} from '@/lib/stortinget-sporsmal';
import { buildHenvisningToSakIdIndex, resolveSporsmalSakId } from '@/lib/sporsmal/sak-link';
import { getSporsmalSearchText } from '@/lib/sporsmal/search-text';
import { resolveSporsmalTheme } from '@/lib/sporsmal/themes';
import { getSakerWithCache } from '@/lib/stortinget-saker-cache';
import { SporsmalDetailContent } from '@/components/sporsmal/sporsmal-detail-content';
import { buildPageMetadata, truncateDescription } from '@/lib/seo/metadata';

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const result = await findSporsmalById(id, STORTINGET_ACTIVE_SESSION_ID);
  if (!result) {
    return buildPageMetadata({
      title: 'Spørsmål ikke funnet',
      description: 'Dette spørsmålet finnes ikke i Stortingets åpne data for valgt sesjon.',
      canonicalPath: `/dashboard/sporsmal/${id}`,
    });
  }
  const title = getSporsmalDetailHeading(result.item);
  return buildPageMetadata({
    title: truncateDescription(title, 70),
    description: truncateDescription(getSporsmalSearchText(result.item)),
    canonicalPath: `/dashboard/sporsmal/${id}`,
    openGraphType: 'article',
    keywords: ['Stortinget', sporsmalTypeLabel(result.type), resolveSporsmalTheme(result.item)],
  });
}

export default async function SporsmalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await findSporsmalById(id, STORTINGET_ACTIVE_SESSION_ID);

  if (!result) {
    notFound();
  }

  const { item: question, type } = result;
  const fullText = getSporsmalSearchText(question);

  const saker = await getSakerWithCache({ includeAll: false, preferDb: true });
  const henvisningIndex = buildHenvisningToSakIdIndex(
    saker.map((sak) => ({ id: sak.id, henvisning: sak.henvisning ?? null })),
  );
  const sakId = resolveSporsmalSakId(fullText, henvisningIndex);

  return (
    <SporsmalDetailContent question={question} type={type} sakId={sakId} />
  );
}
