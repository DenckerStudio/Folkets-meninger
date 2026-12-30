'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useFormbricksConsent } from '@/hooks/use-formbricks-consent';
import { createFormbricksDisplay, submitFormbricksClientResponse } from '@/lib/formbricks/client-response';
import { getPhase1InlineSurvey, isPhase1InlineSurveyConfigured } from '@/lib/formbricks/phase1-config';
import {
  FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH,
  limitFormbricksInlineFreeTextLength,
  prepareFormbricksInlineFreeTextForSubmit,
} from '@/lib/formbricks/meta-url';
import { cn } from '@/lib/utils';

const MIN_DWELL_MS = 30_000;
const STORAGE_PREFIX = 'fm-formbricks-blog-feedback:';

type Props = {
  slug: string;
  articleEndRef: RefObject<HTMLElement | null>;
  forceVisible?: boolean;
};

type UsefulAnswer = 'Ja' | 'Delvis' | 'Nei';
type BalancedAnswer = 'Ja' | 'Nei' | 'Vet ikke';

export function FormbricksBlogFeedbackBlock({ slug, articleEndRef, forceVisible = false }: Props) {
  const { consent } = useFormbricksConsent();
  const [dwellOk, setDwellOk] = useState(forceVisible);
  const [reachedArticleEnd, setReachedArticleEnd] = useState(forceVisible);
  const [dismissed, setDismissed] = useState(false);
  const [submitted, setSubmitted] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(`${STORAGE_PREFIX}${slug}`) === 'done';
    } catch {
      return false;
    }
  });
  const [useful, setUseful] = useState<UsefulAnswer | null>(null);
  const [balanced, setBalanced] = useState<BalancedAnswer | null>(null);
  const [missing, setMissing] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const displayed = useRef(false);

  const storageKey = `${STORAGE_PREFIX}${slug}`;

  useEffect(() => {
    if (forceVisible) return undefined;
    const timer = window.setTimeout(() => setDwellOk(true), MIN_DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [forceVisible]);

  useEffect(() => {
    if (forceVisible) return undefined;
    const target = articleEndRef.current;
    if (!target) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio > 0.2);
        if (visible) setReachedArticleEnd(true);
      },
      { threshold: [0, 0.2, 0.5] },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [articleEndRef, forceVisible]);

  const shouldShow =
    isPhase1InlineSurveyConfigured('blogInline') &&
    consent === 'granted' &&
    !submitted &&
    !dismissed &&
    (forceVisible || (dwellOk && reachedArticleEnd));

  useEffect(() => {
    if (!shouldShow || displayed.current) return;
    displayed.current = true;
    const survey = getPhase1InlineSurvey('blogInline');
    if (survey) void createFormbricksDisplay(survey.surveyId);
  }, [shouldShow]);

  const submit = useCallback(async () => {
    if (!useful || !balanced) {
      setError('Velg svar på de to første spørsmålene.');
      return;
    }
    const survey = getPhase1InlineSurvey('blogInline');
    if (!survey) return;

    setBusy(true);
    setError('');
    const result = await submitFormbricksClientResponse({
      surveyId: survey.surveyId,
      data: {
        [survey.questions.useful]: useful,
        [survey.questions.balanced]: balanced,
        ...(missing.trim()
          ? { [survey.questions.missing]: prepareFormbricksInlineFreeTextForSubmit(missing) }
          : {}),
      },
      finished: true,
      meta: { source: 'blog-inline', url: typeof window !== 'undefined' ? window.location.href : undefined },
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    try {
      window.localStorage.setItem(storageKey, 'done');
    } catch {
      // ignore
    }
    setSubmitted(true);
  }, [useful, balanced, missing, storageKey]);

  if (!shouldShow) return null;

  return (
    <section
      data-fm-formbricks=""
      data-fm-rybbit-block=""
      data-testid="formbricks-blog-feedback"
      className="rr-block rounded-2xl border border-border bg-muted/30 p-5"
      aria-labelledby="formbricks-blog-feedback-title"
    >
      <h2 id="formbricks-blog-feedback-title" className="text-base font-semibold text-foreground">
        Tilbakemelding på artikkelen
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Anonymt — ikke skriv personopplysninger.</p>

      <fieldset className="mt-4 space-y-2">
        <legend className="text-sm font-medium text-foreground">Var denne artikkelen nyttig?</legend>
        <OptionRow>
          {(['Nei', 'Delvis', 'Ja'] as const).map((value) => (
            <ChoiceChip key={value} selected={useful === value} onClick={() => setUseful(value)}>
              {value}
            </ChoiceChip>
          ))}
        </OptionRow>
      </fieldset>

      <fieldset className="mt-4 space-y-2">
        <legend className="text-sm font-medium text-foreground">Virker artikkelen balansert?</legend>
        <OptionRow>
          {(['Nei', 'Vet ikke', 'Ja'] as const).map((value) => (
            <ChoiceChip key={value} selected={balanced === value} onClick={() => setBalanced(value)}>
              {value}
            </ChoiceChip>
          ))}
        </OptionRow>
      </fieldset>

      <label className="mt-4 block space-y-2" htmlFor="formbricks-blog-missing">
        <span className="text-sm font-medium text-foreground">
          Er det noe vi kan gjøre bedre? (valgfritt)
        </span>
        <textarea
          id="formbricks-blog-missing"
          value={missing}
          onChange={(event) =>
            setMissing(limitFormbricksInlineFreeTextLength(event.target.value))
          }
          maxLength={FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH}
          rows={3}
          className="min-h-11 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
          placeholder="Kort og uten navn eller kontaktinfo …"
        />
      </label>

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
          Send tilbakemelding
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
  return <div className="flex flex-wrap gap-2">{children}</div>;
}

function ChoiceChip({
  children,
  selected,
  onClick,
}: {
  children: ReactNode;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors',
        selected ? 'border-brand bg-brand/10 text-brand' : 'border-border bg-card hover:bg-muted',
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}