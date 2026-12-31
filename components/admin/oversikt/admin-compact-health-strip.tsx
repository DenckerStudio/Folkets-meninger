'use client';

import { N8N_HEALTH_TITLE, n8nHealthMessage, formatCountWithCap } from '@/lib/admin/system-health/format';
import type {
  SystemHealthGlitchTip,
  SystemHealthLocalAi,
  SystemHealthN8n,
  SystemHealthUptimeKuma,
} from '@/lib/admin/system-health/types';
import { cn } from '@/lib/utils';

type HealthChipProps = {
  title: string;
  children: React.ReactNode;
  tone?: 'ok' | 'warn' | 'muted' | 'error';
};

function HealthChip({ title, children, tone = 'muted' }: HealthChipProps) {
  return (
    <div
      className={cn(
        'min-w-[9.5rem] flex-1 rounded-lg border px-3 py-2',
        tone === 'ok' && 'border-emerald-500/40 bg-emerald-500/10',
        tone === 'warn' && 'border-amber-500/50 bg-amber-500/10',
        tone === 'error' && 'border-destructive/40 bg-destructive/10',
        tone === 'muted' && 'border-border bg-muted/20',
      )}
    >
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <div className="mt-1 text-sm font-medium text-foreground">{children}</div>
    </div>
  );
}

function n8nTone(n8n: SystemHealthN8n): HealthChipProps['tone'] {
  if (n8n.status !== 'ready') return 'muted';
  return n8n.failedCountCapped || n8n.failedLast24Hours > 0 ? 'warn' : 'ok';
}

function glitchTone(glitch: SystemHealthGlitchTip): HealthChipProps['tone'] {
  if (glitch.status !== 'ready') return 'muted';
  return glitch.unresolvedIssues > 0 ? 'warn' : 'ok';
}

function uptimeTone(uptime: SystemHealthUptimeKuma): HealthChipProps['tone'] {
  if (uptime.status !== 'ready') return uptime.status === 'unavailable' ? 'error' : 'muted';
  if (!uptime.statusPageLinked) return 'muted';
  if (uptime.monitorsDown != null && uptime.monitorsDown > 0) return 'error';
  return 'ok';
}

function localAiTone(localAi: SystemHealthLocalAi): HealthChipProps['tone'] {
  if (localAi.status !== 'ready') return localAi.status === 'unavailable' ? 'error' : 'muted';
  return localAi.modelAvailable ? 'ok' : 'warn';
}

type AdminCompactHealthStripProps = {
  n8n: SystemHealthN8n;
  glitchtip: SystemHealthGlitchTip;
  uptimeKuma: SystemHealthUptimeKuma;
  localAi: SystemHealthLocalAi;
};

export function AdminCompactHealthStrip({
  n8n,
  glitchtip,
  uptimeKuma,
  localAi,
}: AdminCompactHealthStripProps) {
  return (
    <section
      aria-label="Systemhelse"
      data-testid="admin-oversikt-health-strip"
      className="flex flex-wrap gap-2"
    >
      <HealthChip title="Uptime Kuma" tone={uptimeTone(uptimeKuma)}>
        {uptimeKuma.status === 'not_configured' ? (
          <span className="text-muted-foreground">Ikke konfigurert</span>
        ) : null}
        {uptimeKuma.status === 'unavailable' ? (
          <span className="text-destructive">Utilgjengelig</span>
        ) : null}
        {uptimeKuma.status === 'ready' ? (
          <span>{uptimeKuma.summary}</span>
        ) : null}
      </HealthChip>

      <HealthChip title={N8N_HEALTH_TITLE} tone={n8nTone(n8n)}>
        {n8n.status === 'ready' ? (
          <span>
            {formatCountWithCap(n8n.failedLast24Hours, n8n.failedCountCapped)} feil siste 24 t
            {n8n.failedCountCapped ? ' · ufullstendig' : ''}
          </span>
        ) : (
          <span>{n8nHealthMessage(n8n)}</span>
        )}
      </HealthChip>

      <HealthChip title="GlitchTip" tone={glitchTone(glitchtip)}>
        {glitchtip.status === 'not_configured' ? (
          <span className="text-muted-foreground">Ikke konfigurert</span>
        ) : null}
        {glitchtip.status === 'unavailable' ? (
          <span className="text-destructive">Utilgjengelig</span>
        ) : null}
        {glitchtip.status === 'ready' ? (
          <span>{glitchtip.unresolvedIssues} uløste</span>
        ) : null}
      </HealthChip>

      <HealthChip title="Lokal AI" tone={localAiTone(localAi)}>
        {localAi.status === 'not_configured' ? (
          <span className="text-muted-foreground">Ikke konfigurert</span>
        ) : null}
        {localAi.status === 'unavailable' ? (
          <span className="text-destructive">Utilgjengelig</span>
        ) : null}
        {localAi.status === 'ready' ? (
          <span>{localAi.summary}</span>
        ) : null}
      </HealthChip>
    </section>
  );
}