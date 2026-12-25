import Link from 'next/link';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export function AdminBackLink() {
  return (
    <Link
      href={adminHubRoutes.oversikt}
      className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline"
    >
      ← Tilbake til oversikt
    </Link>
  );
}