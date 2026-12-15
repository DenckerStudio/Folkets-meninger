import { redirect } from 'next/navigation';
import { minSideSectionHref } from '@/lib/min-side/sections';

export default async function MinSideStemmePlusRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  let target = minSideSectionHref('stemme-plus');
  if (typeof params.checkout === 'string' && params.checkout.length > 0) {
    const joiner = target.includes('?') ? '&' : '?';
    target = `${target}${joiner}checkout=${encodeURIComponent(params.checkout)}`;
  }
  redirect(target);
}