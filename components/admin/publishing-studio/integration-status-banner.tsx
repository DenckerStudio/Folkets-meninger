import type { PublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import { cn } from '@/lib/utils';

type Props = {
  capabilities: PublishingStudioCapabilities;
  className?: string;
};

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={cn(
        'inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-medium',
        ok
          ? 'border-border bg-card text-foreground'
          : 'border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100',
      )}
    >
      {label}
    </span>
  );
}

export function PublishingIntegrationStatusBanner({ capabilities, className }: Props) {
  const postizOk = Boolean(capabilities.some.postizAdminUrl);
  const listmonkOk = Boolean(capabilities.newsletter.listmonkAdminUrl);

  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground',
        className,
      )}
      role="status"
    >
      <p className="font-medium text-foreground">Koblinger (kun utkast — ingen auto-publisering)</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <StatusPill
          ok={capabilities.storageReady}
          label={
            capabilities.storageReady
              ? 'Utkastlagring: tilkoblet'
              : 'Utkastlagring: mangler service role (lokalt/CI)'
          }
        />
        <StatusPill
          ok={postizOk}
          label={postizOk ? 'Postiz: admin åpen' : 'Postiz: ikke konfigurert i miljøet'}
        />
        <StatusPill
          ok={listmonkOk}
          label={listmonkOk ? 'Listmonk: admin åpen' : 'Listmonk: ikke konfigurert i miljøet'}
        />
      </div>
      {!capabilities.some.postizSyncAvailable || !capabilities.newsletter.listmonkSyncAvailable ? (
        <p className="mt-3 text-sm">
          API-nøkler for direkte synk finnes ikke her — lagre utkast i studioet og fullfør manuelt i
          Postiz eller Listmonk når du er klar.
        </p>
      ) : null}
    </div>
  );
}