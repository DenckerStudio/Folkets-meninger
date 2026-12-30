'use client';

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

function BannerBody({ capabilities }: { capabilities: PublishingStudioCapabilities }) {
  const postizOk = Boolean(capabilities.some.postizAdminUrl);
  const listmonkOk = Boolean(capabilities.newsletter.listmonkAdminUrl);

  return (
  <div
    className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground"
    role="status"
    data-testid="publishing-integration-status-banner"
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

export function publishingIntegrationStatusHasIssue(
  capabilities: PublishingStudioCapabilities,
): boolean {
  return (
    !capabilities.storageReady ||
    !capabilities.some.postizAdminUrl ||
    !capabilities.newsletter.listmonkAdminUrl ||
    !capabilities.some.postizSyncAvailable ||
    !capabilities.newsletter.listmonkSyncAvailable
  );
}

export function PublishingIntegrationStatusBanner({ capabilities, className }: Props) {
  if (!publishingIntegrationStatusHasIssue(capabilities)) {
    return null;
  }

  const postizOk = Boolean(capabilities.some.postizAdminUrl);
  const listmonkOk = Boolean(capabilities.newsletter.listmonkAdminUrl);
  const compactLine = [
    capabilities.storageReady ? 'Lagring ok' : 'Lagring mangler',
    postizOk ? 'Postiz ok' : 'Postiz mangler',
    listmonkOk ? 'Listmonk ok' : 'Listmonk mangler',
  ].join(' · ');

  return (
    <div className={className}>
      <div className="hidden lg:block">
        <BannerBody capabilities={capabilities} />
      </div>
      <p
        className="rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium leading-snug text-amber-950 dark:text-amber-100 lg:hidden"
        data-testid="publishing-integration-status-banner-compact"
        role="status"
      >
        <span className="line-clamp-2">Koblinger: {compactLine}</span>
      </p>
    </div>
  );
}