'use client';

import { Info } from 'lucide-react';
import type { SaksgangCompactTimeline } from '@/lib/saker/saksgang-stage';
import { SAKSGANG_COMPACT_STEP_EXPLANATIONS } from '@/lib/saker/saksgang-stage';
import { useSakTooltipsEnabled } from '@/components/theme-provider';
import { cn } from '@/lib/utils';
import { useId, useState } from 'react';

type SaksgangCompactTimelineProps = {
  timeline: SaksgangCompactTimeline;
  className?: string;
};

function StepExplainer({
  stepId,
  label,
  open,
  onOpenChange,
}: {
  stepId: keyof typeof SAKSGANG_COMPACT_STEP_EXPLANATIONS;
  label: string;
  open: boolean;
  onOpenChange: (next: boolean) => void;
}) {
  const tooltipId = useId();
  return (
  <span className="relative inline-flex">
    <button
      type="button"
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-7 sm:w-7"
      aria-label={`Hva betyr ${label}?`}
      aria-describedby={open ? tooltipId : undefined}
      aria-expanded={open}
      onClick={() => onOpenChange(!open)}
      onBlur={() => onOpenChange(false)}
      onMouseEnter={() => onOpenChange(true)}
      onMouseLeave={() => onOpenChange(false)}
      onFocus={() => onOpenChange(true)}
    >
      <Info className="h-3.5 w-3.5" aria-hidden />
    </button>
    <span
      id={tooltipId}
      role="tooltip"
      className={cn(
        'pointer-events-none absolute bottom-full right-0 z-50 mb-2 w-[min(16rem,calc(100vw-2.5rem))] rounded-lg border border-border bg-popover px-3 py-2 text-xs leading-relaxed text-popover-foreground shadow-lg',
        open ? 'opacity-100' : 'invisible opacity-0',
      )}
    >
      {SAKSGANG_COMPACT_STEP_EXPLANATIONS[stepId]}
    </span>
  </span>
  );
}

const DOT_CLASS = {
  completed: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300',
  current: 'border-brand-accent/50 bg-brand-accent-soft text-brand-accent shadow-sm',
  upcoming: 'border-border bg-muted/40 text-muted-foreground',
} as const;

const LABEL_CLASS = {
  completed: 'text-foreground',
  current: 'text-foreground font-semibold',
  upcoming: 'text-muted-foreground',
} as const;

export function SaksgangCompactTimelineView({ timeline, className }: SaksgangCompactTimelineProps) {
  const showExplainers = useSakTooltipsEnabled();
  const [openStep, setOpenStep] = useState<string | null>(null);

  return (
    <section
      aria-label="Hvor er saken nå?"
      className={cn(
        'rounded-2xl border border-border/80 bg-card/80 p-3 shadow-sm sm:p-4',
        className,
      )}
    >
      <h2 className="text-sm font-semibold text-foreground sm:text-base">Hvor er saken nå?</h2>
      <ol className="mt-3 grid grid-cols-5 gap-1 sm:flex sm:items-start sm:justify-between sm:gap-2">
        {timeline.steps.map((step, index) => {
          const isLast = index === timeline.steps.length - 1;
          return (
            <li key={step.id} className="relative flex min-w-0 flex-col items-center text-center sm:flex-1">
              {!isLast ? (
                <span
                  className="pointer-events-none absolute left-[calc(50%+0.75rem)] top-3 hidden h-px w-[calc(100%-1.5rem)] bg-border sm:block"
                  aria-hidden
                />
              ) : null}
              <div
                className={cn(
                  'relative z-10 flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold sm:h-9 sm:w-9',
                  DOT_CLASS[step.status],
                )}
                aria-current={step.status === 'current' ? 'step' : undefined}
              >
                {index + 1}
              </div>
              <StepLabelRow
                stepId={step.id}
                label={step.label}
                status={step.status}
                dateLabel={step.dateLabel}
                showExplainers={showExplainers}
                explainerOpen={openStep === step.id}
                onExplainerOpen={(open) => setOpenStep(open ? step.id : null)}
              />
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function StepLabelRow({
  label,
  status,
  dateLabel,
  stepId,
  showExplainers,
  explainerOpen,
  onExplainerOpen,
}: {
  label: string;
  status: 'completed' | 'current' | 'upcoming';
  dateLabel: string | null;
  stepId: keyof typeof SAKSGANG_COMPACT_STEP_EXPLANATIONS;
  showExplainers: boolean;
  explainerOpen: boolean;
  onExplainerOpen: (open: boolean) => void;
}) {
  return (
    <div className="mt-1.5 flex w-full min-w-0 flex-col items-center gap-0.5 px-0.5">
      <div className="flex items-center justify-center gap-0.5">
        <span className={cn('text-[0.65rem] leading-tight sm:text-xs', LABEL_CLASS[status])}>{label}</span>
        {showExplainers ? (
          <StepExplainer
            stepId={stepId}
            label={label}
            open={explainerOpen}
            onOpenChange={onExplainerOpen}
          />
        ) : null}
      </div>
      {status === 'current' ? (
        <span className="rounded-full bg-brand-accent-soft px-1.5 py-0.5 text-[0.6rem] font-medium text-brand-accent sm:text-[0.65rem]">
          Nå
        </span>
      ) : null}
      {dateLabel ? (
        <span className="hidden text-[0.6rem] text-muted-foreground sm:block">{dateLabel}</span>
      ) : null}
    </div>
  );
}