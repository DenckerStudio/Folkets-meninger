import { redirect } from 'next/navigation';

/** Legacy-lenke, beholdt som redirect. */
export default function MinSideStemmerOgMeningerRedirect() {
  redirect('/dashboard/min-side/mine-holdninger');
}