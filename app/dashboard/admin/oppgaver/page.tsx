import { redirect } from 'next/navigation';
import { ADMIN_OPPGAVER_VIKUNJA_URL } from '@/lib/admin/nav';

/** Bevarer bokmerker til den avviklede hub-siden; sender videre til Vikunja. */
export default function AdminOppgaverRedirectPage() {
  redirect(ADMIN_OPPGAVER_VIKUNJA_URL);
}