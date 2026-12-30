'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useFormbricksConsent } from '@/hooks/use-formbricks-consent';
import { createFormbricksDisplay, submitFormbricksClientResponse } from '@/lib/formbricks/client-response';
import { getPhase1InlineSurvey, isPhase1InlineSurveyConfigured } from '@/lib/formbricks/phase1-config';
import {
  isSearchFeedbackCooldownActive,
  writeSearchFeedbackLastSubmitted,
} from '@/lib/formbricks/search-feedback-eligibility';
import { cn } from '@/lib/utils';

type FoundAnswer = 'Ja' | 'Delvis' | 'Nei';
type ProblemAnswer = 'For få treff' | 'Urelevante treff' | 'Klarte ikke å forstå resultatene';

type Props = {
  open: boolean;
  forceVisible?: boolean;
};

export function FormbricksSearchFeedbackBlock({ open, forceVisible = false }: Props) {
  const { consent } = useFormbricksConsent();
  const [found, setFound] = useState<FoundAnswer | null>(null);
  const [problem, setProblem] = useState<ProblemAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const displayed = useRef(false);

  const consentOk = consent === 'granted';
  const configured = isPhase1InlineSurveyConfigured('searchInline');
  const cooldown = !forceVisible && isSearchFeedbackCooldownActive();
  const visible =
    !done &&
    !dismissed &&
    (forceVisible || (open && consentOk && configured && !cooldown));

  useEffect(() => {
    if (!visible || displayed.current) return;
    displayed.current = true;
    const survey = getPhase1InlineSurvey('searchInline');
    if (survey) void createFormbricksDisplay(survey.surveyId);
  }, [visible]);

  const submit = useCallback(async () => {
    if (!found) {
      setError('Velg om du fant det du lette etter.');
      return;
    }
    if (found === 'Nei' && !problem) {
      setError('Velg hva som var problemet.');
      return;
    }
    const survey = getPhase1InlineSurvey('searchInline');
    if (!survey) return;

    setBusy(true);
    setError('');
    const data: Record<string, string> = {
      [survey.questions.found]: found,
    };
    if (found === 'Nei' && problem) {
      data[survey.questions.problem] = problem;
    }

    const result = await submitFormbricksClientResponse({
      surveyId: survey.surveyId,
      data,
      finished: true,
      meta: { source: 'search-inline', url: typeof window !== 'undefined' ? window.location.href : undefined },
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    writeSearchFeedbackLastSubmitted();
    setDone(true);
  }, [found, problem]);

  if (!visible) return null;

  return (
    <section
      data-fm-formbricks=""
      data-fm-rybbit-block=""
      data-testid="formbricks-search-feedback"
      className="rr-block rounded-2xl border border-border bg-muted/30 p-5"
      aria-labelledby="formbricks-search-feedback-title"
    >
      <h2 id="formbricks-search-feedback-title" className="text-base font-semibold text-foreground">
        Hjelp oss å forbedre søket
      </h2>

      <fieldset className="mt-4 space-y-2">
        <legend className="text-sm font-medium text-foreground">Fant du det du lette etter?</legend>
        <OptionRow>
          {(['Nei', 'Delvis', 'Ja'] as const).map((value) => (
            <Chip key={value} pressed={found === value} onClick={() => setFound(value)}>
              {value}
            </Chip>
          ))}
        </OptionRow>
      </fieldset>

      {found === 'Nei' ? (
        <fieldset className="mt-4 space-y-2">
          <legend className="text-sm font-medium text-foreground">Hva var problemet?</legend>
          <OptionRow>
            {(
              ['For få treff', 'Urelevante treff', 'Klarte ikke å forstå resultatene'] as const
            ).map((value) => (
              <Chip key={value} pressed={problem === value} onClick={() => setProblem(value)}>
                {value}
              </Chip>
            ))}
          </OptionRow>
        </fieldset>
      ) : null}

      {error ? (
        <p className="mt-2 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="button"
          disabled={busy}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-foreground hover:bg-brand/90 disabled:opacity-60"
          onClick={() => void submit()}
        >
          Send
        </button>
        <button
          type="button"
          className="inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-medium text-muted-foreground hover:text-foreground"
          onClick={() => setDismissed(true)}
        >
          Lukk
        </button>
      </div>
    </section>
  );
}

function OptionRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">{children}</div>;
}

function Chip({
  children,
  pressed,
  onClick,
}: {
  children: ReactNode;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        'inline-flex min-h-11 items-center rounded-full border px-4 text-left text-sm font-medium transition-colors',
        pressed ? 'border-brand bg-brand/10 text-brand' : 'border-border bg-card hover:bg-muted',
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}