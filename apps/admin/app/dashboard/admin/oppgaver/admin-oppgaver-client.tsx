import { ExternalLink } from 'lucide-react';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { buttonVariants } from '@/components/ui/button';
import {
  ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL,
  ADMIN_OPPGAVER_VIKUNJA_URL,
} from '@/lib/admin/nav';
import { cn } from '@/lib/utils';

export default function AdminOppgaverClient() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <AdminBackLink />
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Oppgaver</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Oppgavene administreres nå i Vikunja. Bruk lenken under for å åpne oppgaveoversikten.
        </p>
        <a
          href={ADMIN_OPPGAVER_VIKUNJA_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL}
          className={cn(
            buttonVariants({ variant: 'default', size: 'lg' }),
            'mt-6 inline-flex min-h-11 gap-2',
          )}
        >
          Åpne Vikunja
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}