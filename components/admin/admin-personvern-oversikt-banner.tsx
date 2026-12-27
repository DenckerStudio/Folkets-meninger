import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { getPersonvernOversiktAlert } from '@/lib/admin/site-feedback/personvern-oversikt';

/**
 * Liten, selvstendig varsling for admin-Oversikt.
 * Ved sammenslåing med #569 (`lib/admin/oversikt/personvern.ts`): behold bare én av dem.
 */
export async function AdminPersonvernOversiktBanner() {
  const alert = await getPersonvernOversiktAlert();
  if (!alert) return null;

  const parts: string[] = [];
  if (alert.overdueCount > 0) {
    parts.push(
      alert.overdueCount === 1
        ? '1 personvernhenvendelse har utløpt svarfrist'
        : `${alert.overdueCount} personvernhenvendelser har utløpt svarfrist`,
    );
  }
  if (alert.nearingCount > 0) {
    parts.push(
      alert.nearingCount === 1
        ? '1 personvernhenvendelse nærmer seg fristen'
        : `${alert.nearingCount} personvernhenvendelser nærmer seg fristen`,
    );
  }

  return (
    <div
      className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 shadow-sm"
      role="status"
      data-testid="admin-personvern-oversikt-banner"
    >
      <div className="flex flex-wrap items-start gap-3">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-medium text-foreground">Personvernfrister</p>
          <p className="text-sm text-muted-foreground">{parts.join(' · ')}.</p>
          <Link
            href={alert.henvendelserUrl}
            className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline"
          >
            Gå til Henvendelser
          </Link>
        </div>
      </div>
    </div>
  );
}