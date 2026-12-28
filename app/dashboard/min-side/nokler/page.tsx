import { redirect } from 'next/navigation';
import { minSideLegacyStemmePlusSettingsHref } from '@/lib/min-side/settings';

/** Legacy-lenke, beholdt som redirect. */
export default function MinSideNoklerRedirect() {
  redirect(minSideLegacyStemmePlusSettingsHref());
}