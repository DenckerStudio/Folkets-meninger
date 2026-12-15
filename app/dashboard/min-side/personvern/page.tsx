import { redirect } from 'next/navigation';

/** Legacy-lenke, beholdt som redirect. */
export default function MinSidePersonvernRedirect() {
  redirect('/dashboard/min-side/innstillinger?del=personvern');
}