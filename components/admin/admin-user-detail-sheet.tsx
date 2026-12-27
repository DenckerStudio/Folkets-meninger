'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { Loader2 } from 'lucide-react';
import { ResponsiveEditorSheet } from '@/components/admin/app-future/responsive-editor-sheet';
import { formatWhen } from '@/components/appens-fremtid/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import {
  henvendelseWorkflowLabel,
  workflowFromContactMessageStatus,
  workflowFromSiteFeedbackStatus,
} from '@/lib/admin/henvendelser/workflow-status';
import type { AdminUserDetail } from '@/lib/admin/users/detail';
import type { AdminUserRow } from '@/lib/admin/users/types';
import { formatDate as formatAppDate } from '@/lib/format/date';
import { formatSupportPoolAmountLine } from '@/lib/stemme-plus/support-pool-format';

function displayName(user: AdminUserRow): string {
  if (user.displayName?.trim()) return user.displayName.trim();
  const parts = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  if (parts) return parts;
  return user.email ?? 'Ukjent bruker';
}

function StemmePlusSupportPoolBlock({ detail }: { detail: AdminUserDetail }) {
  const pool = detail.stemmePlusSupport.pool;
  if (!pool) return null;
  const breakdown = detail.stemmePlusSupport.breakdown;
  return (
    <div className="space-y-2 text-sm">
      <p className="font-medium text-foreground">{pool.title}</p>
      <p className="text-muted-foreground">
        {formatSupportPoolAmountLine(pool.raised_nok, pool.target_amount_nok)} (
        {pool.percent.toLocaleString('nb-NO', { maximumFractionDigits: 1 })} %)
      </p>
      {breakdown ? (
        <p className="text-muted-foreground">
          Fordeling i perioden:{' '}
          <span className="text-foreground">{breakdown.monthlyNok.toLocaleString('nb-NO')} kr</span> fra
          månedlige bidrag ·{' '}
          <span className="text-foreground">{breakdown.oneTimeNok.toLocaleString('nb-NO')} kr</span> fra
          engangsbidrag
        </p>
      ) : null}
    </div>
  );
}

function formatShortDate(value: string | null): string {
  if (!value) return '—';
  return (
    formatAppDate(value, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }) || '—'
  );
}

export type AdminUserDetailSheetProps = {
  userId: string | null;
  onClose: () => void;
  detailApiBase?: string;
};

export function AdminUserDetailSheet({
  userId,
  onClose,
  detailApiBase = '/api/admin/users',
}: AdminUserDetailSheetProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);

  const load = useCallback(() => {
    if (!userId) return;
    startTransition(async () => {
      setError(null);
      const res = await fetch(`${detailApiBase}/${encodeURIComponent(userId)}/detail`);
      const data = (await res.json().catch(() => ({}))) as AdminUserDetail & { error?: string };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke laste bruker.');
        setDetail(null);
        return;
      }
      setDetail(data);
    });
  }, [detailApiBase, userId]);

  useEffect(() => {
    if (!userId) return;
    load();
  }, [load, userId]);

  const user = detail?.user;

  return (
    <ResponsiveEditorSheet
      open={Boolean(userId)}
      onClose={onClose}
      title={user ? displayName(user) : 'Bruker'}
      description={user?.email ?? undefined}
    >
      <div className="space-y-6" data-testid="admin-user-detail-sheet">
        {pending && !detail ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Laster bruker…
          </p>
        ) : null}
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {detail && user ? (
          <>
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Konto</h3>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Status</dt>
                  <dd>
                    <Badge variant={user.isDeactivated ? 'outline' : 'default'}>
                      {user.isDeactivated ? 'Deaktivert' : 'Aktiv'}
                    </Badge>
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Rolle</dt>
                  <dd>{user.isAdmin ? 'Administrator' : 'Medlem'}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">Stemme+</dt>
                  <dd>
                    {user.subscriptionTier === 'stemme_plus' ? (
                      <span>
                        Aktiv
                        {user.subscriptionStatus ? ` (${user.subscriptionStatus})` : ''}
                      </span>
                    ) : (
                      'Ikke medlem'
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Registrert</dt>
                  <dd>{formatShortDate(user.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Sist innlogget</dt>
                  <dd>{formatShortDate(user.lastSignInAt)}</dd>
                </div>
              </dl>
            </section>

            {user.subscriptionTier === 'stemme_plus' ? (
              <section className="space-y-2" data-testid="admin-user-stemme-plus-support">
                <h3 className="text-sm font-semibold text-foreground">Støttemål (felles)</h3>
                {detail.stemmePlusSupport.dataMissing ? (
                  <p className="text-sm text-muted-foreground">
                    Støttedata er ikke tilgjengelig i dette miljøet.
                  </p>
                ) : detail.stemmePlusSupport.pool ? (
                  <StemmePlusSupportPoolBlock detail={detail} />
                ) : (
                  <p className="text-sm text-muted-foreground">Ingen aktivt støttemål er satt opp.</p>
                )}
              </section>
            ) : null}

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Aktivitet (omtrent)</h3>
              <p className="text-sm text-muted-foreground">
                {detail.activity.pollVotesApprox != null
                  ? `${detail.activity.pollVotesApprox} avstemninger`
                  : 'Avstemninger: —'}
                {' · '}
                {detail.activity.opinionsApprox != null
                  ? `${detail.activity.opinionsApprox} meninger`
                  : 'Meninger: —'}
              </p>
            </section>

            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Henvendelser</h3>
              {detail.inquiries.innspill.length === 0 && detail.inquiries.kontakt.length === 0 ? (
                <p className="text-sm text-muted-foreground">Ingen registrerte henvendelser på denne e-posten.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {detail.inquiries.innspill.map((row) => (
                    <li key={row.id} className="rounded-lg border border-border p-3">
                      <p className="text-xs text-muted-foreground">
                        Innspill · {formatWhen(row.created_at)} ·{' '}
                        {henvendelseWorkflowLabel(workflowFromSiteFeedbackStatus(row.status))}
                      </p>
                      <p className="mt-1 line-clamp-3 text-foreground">{row.message}</p>
                      <Link
                        href={`${adminHubRoutes.innhold.henvendelser}?fane=innspill`}
                        className="mt-2 inline-flex min-h-11 items-center text-brand hover:underline"
                      >
                        Åpne i Henvendelser
                      </Link>
                    </li>
                  ))}
                  {detail.inquiries.kontakt.map((row) => (
                    <li key={row.id} className="rounded-lg border border-border p-3">
                      <p className="text-xs text-muted-foreground">
                        Kontakt · {formatWhen(row.created_at)} ·{' '}
                        {henvendelseWorkflowLabel(workflowFromContactMessageStatus(row.status))}
                      </p>
                      <p className="mt-1 line-clamp-3 text-foreground">{row.message}</p>
                      <Link
                        href={`${adminHubRoutes.innhold.henvendelser}?fane=kontakt`}
                        className="mt-2 inline-flex min-h-11 items-center text-brand hover:underline"
                      >
                        Åpne i Henvendelser
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" className="min-h-11" onClick={load} disabled={pending}>
                Oppdater
              </Button>
            </div>
          </>
        ) : null}
      </div>
    </ResponsiveEditorSheet>
  );
}