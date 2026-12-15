import { redirect } from 'next/navigation';

/** Legacy-lenke, beholdt som redirect. */
export default function MinSideNoklerRedirect() {
  redirect('/dashboard/min-side/innstillinger?del=stemme-plus');
}