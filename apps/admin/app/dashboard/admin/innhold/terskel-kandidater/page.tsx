import Link from 'next/link';
import { requireAdminPage } from '@/lib/admin/gate';
import { listAdminPollThresholdCandidates } from '@/lib/admin/poll-threshold/service';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { PageHeader } from '@/components/page-header';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { cn } from '@/lib/utils';
import type { PollThresholdCriterionResult } from '@/lib/polls/threshold/types';

export const dynamic = 'force-dynamic';

const STATUS_LABEL: Record<PollThresholdCriterionResult['status'], string> = {
  met: 'Oppfylt',
  not_met: 'Ikke oppfylt',
  missing_data: 'Mangler data',
};

const STATUS_CLASS: Record<PollThresholdCriterionResult['status'], string> = {
  met: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200',
  not_met: 'bg-muted text-muted-foreground',
  missing_data: 'bg-amber-100 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100',
};

export default async function AdminPollThresholdCandidatesPage() {
  await requireAdminPage(adminHubRoutes.innhold.terskelKandidater);
  const candidates = await listAdminPollThresholdCandidates();

  return (
    <div className="space-y-6" lang="nb-NO">
      <AdminBackLink />
      <PageHeader
        as="h2"
        title="Terskelkandidater"
        description="Temaer vurdert mot regelen for når vi foreslår en avstemning. Varselført utkast opprettes bare når alle kriterier er oppfylt, inkludert uenighetsdata."
      />

      {candidates.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Ingen kandidater akkurat nå. Cron-jobben oppdaterer listen når signalene er sterke nok.
        </p>
      ) : (
        <ul className="space-y-4">
          {candidates.map((row) => (
            <li
              key={row.id}
              className="rounded-xl border border-border bg-card p-4 shadow-sm"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <h3 className="text-base font-semibold text-foreground">
                    {row.title ?? `Tema ${row.researchTopicId.slice(0, 8)}`}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Score {row.weightedScore}
                    {row.issueId ? (
                      <>
                        {' '}
                        · Sak{' '}
                        <span className="font-mono tabular-nums">{row.issueId}</span>
                      </>
                    ) : null}
                  </p>
                  {row.alertedAt ? (
                    <p className="text-sm text-foreground">
                      Varsel sendt{' '}
                      {new Date(row.alertedAt).toLocaleString('nb-NO', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                  ) : row.eligible ? null : (
                    <p className="text-sm text-muted-foreground">Venter på full terskel</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={row.topicHref}
                    className="inline-flex min-h-11 min-w-[44px] items-center justify-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted"
                  >
                    Åpne tema
                  </Link>
                  {row.pollEditHref ? (
                    <Link
                      href={row.pollEditHref}
                      className="inline-flex min-h-11 min-w-[44px] items-center justify-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:opacity-90"
                    >
                      Gå til utkast
                    </Link>
                  ) : null}
                </div>
              </div>

              <ul className="mt-4 space-y-2 border-t border-border pt-4">
                {row.criteria.map((criterion) => (
                  <li
                    key={criterion.id}
                    className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="font-medium text-foreground">{criterion.label}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          'inline-flex min-h-7 items-center rounded-md px-2 text-xs font-medium',
                          STATUS_CLASS[criterion.status],
                        )}
                      >
                        {STATUS_LABEL[criterion.status]}
                      </span>
                      <span className="text-muted-foreground">{criterion.detail}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}