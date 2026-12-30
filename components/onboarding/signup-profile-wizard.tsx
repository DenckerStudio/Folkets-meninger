'use client';

import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import {
  POLITICAL_KNOWLEDGE_LABELS,
  POLITICAL_KNOWLEDGE_MAX,
  POLITICAL_KNOWLEDGE_MIN,
  SIGNUP_AGE_GROUP_LABELS,
  SIGNUP_AGE_GROUPS,
  SIGNUP_PROFILE_QUESTIONS,
  SIGNUP_REFERRAL_SOURCE_LABELS,
  SIGNUP_REFERRAL_SOURCES,
  SIGNUP_TOPIC_OPTIONS,
  SIGNUP_USAGE_PURPOSE_LABELS,
  SIGNUP_USAGE_PURPOSES,
  type SignupAgeGroup,
  type SignupProfileQuestionId,
  type SignupReferralSource,
  type SignupUsagePurpose,
} from '@/lib/onboarding/signup-profile-config';
import { NORWAY_COUNTIES } from '@/lib/polls/norway-counties';
import type { SignupAttributionPayload } from '@/lib/personalization/signup-attribution';
import { cn } from '@/lib/utils';

export type SignupProfileDraft = {
  referral_source: SignupReferralSource | null;
  political_knowledge: number | null;
  topic_interests: string[];
  usage_purposes: SignupUsagePurpose[];
  fylke_code: string;
  age_group: SignupAgeGroup | null;
};

const EMPTY_DRAFT: SignupProfileDraft = {
  referral_source: null,
  political_knowledge: null,
  topic_interests: [],
  usage_purposes: [],
  fylke_code: '',
  age_group: null,
};

type SignupProfileWizardProps = {
  onFinish: (result: {
    account: Record<string, unknown>;
    anonymous: SignupAttributionPayload | null;
  }) => Promise<void>;
  onSkipAll: () => Promise<void>;
  onBackToWelcome?: () => void;
  busy: boolean;
};

export function SignupProfileWizard({
  onFinish,
  onSkipAll,
  onBackToWelcome,
  busy,
}: SignupProfileWizardProps) {
  const reducedMotion = usePrefersReducedMotion();
  const questionIds = useMemo(
    () => SIGNUP_PROFILE_QUESTIONS.map((q) => q.id),
    [],
  );
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [draft, setDraft] = useState<SignupProfileDraft>(EMPTY_DRAFT);
  const [answered, setAnswered] = useState<Set<SignupProfileQuestionId>>(() => new Set());

  const questionId = questionIds[index] ?? questionIds[0];
  const question = SIGNUP_PROFILE_QUESTIONS.find((q) => q.id === questionId)!;
  const isLast = index >= questionIds.length - 1;

  const go = (nextIndex: number, dir: 1 | -1) => {
    setDirection(dir);
    setIndex(Math.max(0, Math.min(questionIds.length - 1, nextIndex)));
  };

  const handlePrimary = async () => {
    const nextAnswered = new Set(answered).add(questionId);
    if (isLast) {
      await onFinish({
        account: buildAccountPayloadFrom(nextAnswered, draft),
        anonymous: buildAnonymousPayloadFrom(nextAnswered, draft),
      });
      return;
    }
    setAnswered(nextAnswered);
    go(index + 1, 1);
  };

  const skipQuestion = async () => {
    const nextDraft = clearQuestionDraft(draft, questionId);
    const nextAnswered = new Set(answered);
    nextAnswered.delete(questionId);
    if (isLast) {
      await onFinish({
        account: buildAccountPayloadFrom(nextAnswered, nextDraft),
        anonymous: buildAnonymousPayloadFrom(nextAnswered, nextDraft),
      });
      return;
    }
    setDraft(nextDraft);
    setAnswered(nextAnswered);
    go(index + 1, 1);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Spørsmål {index + 1} av {questionIds.length}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 rounded-lg text-muted-foreground"
          disabled={busy}
          onClick={() => void onSkipAll()}
        >
          Hopp over alle
        </Button>
      </div>

      <div className="min-h-[14rem]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={questionId}
            initial={reducedMotion ? false : { opacity: 0, x: direction * 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: direction * -12 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            <h2 className="text-lg font-semibold text-foreground">{question.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{question.description}</p>
            <div className="mt-4">{renderQuestion(questionId, draft, setDraft)}</div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="sticky bottom-0 -mx-5 mt-4 border-t border-border bg-card px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4 sm:-mx-8 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 rounded-xl"
            disabled={busy}
            onClick={() => void skipQuestion()}
          >
            Hopp over
          </Button>
          <div className="flex gap-2">
            {index > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 rounded-xl"
                disabled={busy}
                onClick={() => go(index - 1, -1)}
              >
                Tilbake
              </Button>
            ) : onBackToWelcome ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 rounded-xl"
                disabled={busy}
                onClick={onBackToWelcome}
              >
                Tilbake
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              className="min-h-11 rounded-xl bg-brand text-brand-foreground hover:bg-brand/90"
              disabled={busy}
              onClick={() => void handlePrimary()}
            >
              {isLast ? 'Lagre og fortsett' : 'Neste'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function renderQuestion(
  id: SignupProfileQuestionId,
  draft: SignupProfileDraft,
  setDraft: React.Dispatch<React.SetStateAction<SignupProfileDraft>>,
) {
  switch (id) {
    case 'referral':
      return (
        <div className="space-y-3">
          <OptionGrid>
            {SIGNUP_REFERRAL_SOURCES.map((source) => (
              <ToggleChip
                key={source}
                active={draft.referral_source === source}
                label={SIGNUP_REFERRAL_SOURCE_LABELS[source]}
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    referral_source: prev.referral_source === source ? null : source,
                  }))
                }
              />
            ))}
          </OptionGrid>
        </div>
      );
    case 'knowledge':
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: POLITICAL_KNOWLEDGE_MAX - POLITICAL_KNOWLEDGE_MIN + 1 }, (_, i) => {
              const value = i + POLITICAL_KNOWLEDGE_MIN;
              const active = draft.political_knowledge === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      political_knowledge: p.political_knowledge === value ? null : value,
                    }))
                  }
                  className={cn(
                    'flex min-h-11 flex-col items-center justify-center rounded-xl border px-1 text-xs font-semibold',
                    active
                      ? 'border-brand bg-brand/10 text-brand'
                      : 'border-border bg-card text-foreground',
                  )}
                >
                  {value}
                </button>
              );
            })}
          </div>
          <p className="text-center text-xs text-muted-foreground">
            {draft.political_knowledge != null
              ? POLITICAL_KNOWLEDGE_LABELS[draft.political_knowledge]
              : 'Velg et tall — eller hopp over'}
          </p>
        </div>
      );
    case 'topics':
      return (
        <OptionGrid>
          {SIGNUP_TOPIC_OPTIONS.map((topic) => (
            <ToggleChip
              key={topic}
              active={draft.topic_interests.includes(topic)}
              label={topic}
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  topic_interests: prev.topic_interests.includes(topic)
                    ? prev.topic_interests.filter((t) => t !== topic)
                    : [...prev.topic_interests, topic],
                }))
              }
            />
          ))}
        </OptionGrid>
      );
    case 'purpose':
      return (
        <OptionGrid>
          {SIGNUP_USAGE_PURPOSES.map((purpose) => (
            <ToggleChip
              key={purpose}
              active={draft.usage_purposes.includes(purpose)}
              label={SIGNUP_USAGE_PURPOSE_LABELS[purpose]}
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  usage_purposes: prev.usage_purposes.includes(purpose)
                    ? prev.usage_purposes.filter((p) => p !== purpose)
                    : [...prev.usage_purposes, purpose],
                }))
              }
            />
          ))}
        </OptionGrid>
      );
    case 'fylke':
      return (
        <label className="block max-w-sm">
          <select
            value={draft.fylke_code}
            onChange={(e) => setDraft((p) => ({ ...p, fylke_code: e.target.value }))}
            className="mt-1 block min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="">Vil ikke oppgi</option>
            {NORWAY_COUNTIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      );
    case 'age':
      return (
        <OptionGrid>
          {SIGNUP_AGE_GROUPS.map((group) => (
            <ToggleChip
              key={group}
              active={draft.age_group === group}
              label={SIGNUP_AGE_GROUP_LABELS[group]}
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  age_group: prev.age_group === group ? null : group,
                }))
              }
            />
          ))}
        </OptionGrid>
      );
    default: {
      const exhaustive: never = id;
      return exhaustive;
    }
  }
}

function OptionGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{children}</div>;
}

function buildAnonymousPayloadFrom(
  answeredIds: Set<SignupProfileQuestionId>,
  state: SignupProfileDraft,
): SignupAttributionPayload | null {
  const parts: SignupAttributionPayload = {
    referral_source: null,
    fylke_code: null,
    age_group: null,
  };
  if (answeredIds.has('referral') && state.referral_source) {
    parts.referral_source = state.referral_source;
  }
  if (answeredIds.has('fylke') && state.fylke_code.trim()) {
    parts.fylke_code = state.fylke_code.trim();
  }
  if (answeredIds.has('age') && state.age_group) {
    parts.age_group = state.age_group;
  }
  if (!parts.referral_source && !parts.fylke_code && !parts.age_group) return null;
  return parts;
}

function buildAccountPayloadFrom(
  answeredIds: Set<SignupProfileQuestionId>,
  state: SignupProfileDraft,
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (answeredIds.has('topics')) {
    body.topic_interests = state.topic_interests;
  }
  if (answeredIds.has('knowledge')) {
    body.political_knowledge = state.political_knowledge;
  }
  if (answeredIds.has('purpose')) {
    body.usage_purposes = state.usage_purposes;
  }
  return body;
}

export function clearQuestionDraft(
  draft: SignupProfileDraft,
  id: SignupProfileQuestionId,
): SignupProfileDraft {
  switch (id) {
    case 'referral':
      return { ...draft, referral_source: null };
    case 'knowledge':
      return { ...draft, political_knowledge: null };
    case 'topics':
      return { ...draft, topic_interests: [] };
    case 'purpose':
      return { ...draft, usage_purposes: [] };
    case 'fylke':
      return { ...draft, fylke_code: '' };
    case 'age':
      return { ...draft, age_group: null };
    default: {
      const exhaustive: never = id;
      return exhaustive;
    }
  }
}

function ToggleChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors',
        active ? 'border-brand bg-brand/10 text-foreground' : 'border-border bg-card hover:bg-muted/50',
      )}
    >
      <span>{label}</span>
      {active ? <CheckCircle2 className="h-4 w-4 shrink-0 text-brand" aria-hidden /> : null}
    </button>
  );
}