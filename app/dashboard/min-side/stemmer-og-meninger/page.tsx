import { redirect } from 'next/navigation';
import { minSideSectionHref } from '@/lib/min-side/sections';

export default function MinSideStemmerOgMeningerRedirect() {
  redirect(minSideSectionHref('stemmer-og-meninger'));
}