import { redirect } from 'next/navigation';
import { minSideSectionHref } from '@/lib/min-side/sections';

export default function MinSideVarslerRedirect() {
  redirect(minSideSectionHref('varsler'));
}