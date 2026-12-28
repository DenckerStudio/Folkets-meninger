import { CalendarDays } from 'lucide-react';
import { RedaksjonellKalenderClient } from '@/components/admin/redaksjonell-kalender/redaksjonell-kalender-client';
import { loadEditorialCalendar, parseCalendarWindow } from '@/lib/admin/redaksjonell-kalender/aggregate';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export const dynamic = 'force-dynamic';

export default async function AdminRedaksjonellKalenderPage() {
  await requireAdminPage(adminHubRoutes.kalender);

  const window = parseCalendarWindow(new URLSearchParams());
  const initial = await loadEditorialCalendar(window);

  return (
    <div className="min-w-0 space-y-6" lang="nb-NO">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-foreground sm:text-2xl">
          <CalendarDays className="h-6 w-6 shrink-0 text-brand" aria-hidden />
          Redaksjonell kalender
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Oversikt over blogg, nyhetsbrev og sosiale medier. Du kan flytte planlagte lokale utkast til
          ny dag uten å publisere; eksterne elementer åpnes i CMS, Listmonk eller Postiz.
        </p>
      </div>
      <RedaksjonellKalenderClient initial={initial} />
    </div>
  );
}