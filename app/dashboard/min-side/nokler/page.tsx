import { redirect } from 'next/navigation';
import { minSideSectionHref } from '@/lib/min-side/sections';

export default function MinSideNoklerRedirect() {
  redirect(minSideSectionHref('nokler'));
}