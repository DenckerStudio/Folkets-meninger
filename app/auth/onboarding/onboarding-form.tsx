'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import FadeIn from '@/components/fade-in';
import { OnboardingStepper } from '@/components/onboarding/onboarding-stepper';
import { SignupProfileWizard } from '@/components/onboarding/signup-profile-wizard';
import { useAuth } from '@/hooks/use-auth';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { useAppPreferences } from '@/components/theme-provider';
import {
  getOnboardingStep,
  nextOnboardingStepId,
  ONBOARDING_PATH,
  postOnboardingDestination,
  previousOnboardingStepId,
  type OnboardingStepId,
} from '@/lib/onboarding';
import { loginWithNext, toRelativeNext } from '@/lib/safe-redirect';
import { isAiChatEnabledPublic } from '@/lib/product/flags';
import {
  readSignupAttributionClientFlag,
  writeSignupAttributionClientFlag,
} from '@/lib/personalization/signup-attribution';
import { shouldShowExtraPoliticalHelp } from '@/lib/personalization/user-personalization';

type Direction = 1 | -1;

export function OnboardingForm() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = toRelativeNext(searchParams.get('next'));
  const reducedMotion = usePrefersReducedMotion();
  const [, setPreferences] = useAppPreferences();

  const [step, setStep] = useState<OnboardingStepId>('welcome');
  const [direction, setDirection] = useState<Direction>(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const current = useMemo(() => getOnboardingStep(step), [step]);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(loginWithNext(ONBOARDING_PATH));
      return;
    }

    fetch('/api/user/onboarding')
      .then((res) => res.json())
      .then((data) => {
        if (data.needs_onboarding === false) {
          router.replace(postOnboardingDestination(nextPath));
        }
      })
      .catch(() => {});
  }, [user, loading, router, nextPath]);

  const complete = async (options?: { startTour?: boolean }) => {
    setBusy(true);
    setError('');
    try {
      await fetch('/api/user/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'complete' }),
      });
      router.replace(postOnboardingDestination(nextPath, { startTour: options?.startTour }));
      router.refresh();
    } catch {
      setError('Kunne ikke fullføre. Prøv igjen.');
      setBusy(false);
    }
  };

  const skipWizard = async () => {
    setBusy(true);
    try {
      await fetch('/api/user/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'skip' }),
      });
    } catch {
      // continue
    }
    router.replace(postOnboardingDestination(nextPath));
    router.refresh();
  };

  const persistProfile = async (result: {
    account: {
      topic_interests: string[];
      political_knowledge: number | null;
      usage_purposes: string[];
    };
    anonymous: import('@/lib/personalization/signup-attribution').SignupAttributionPayload | null;
  }) => {
    setBusy(true);
    setError('');
    try {
      const hasAccount =
        result.account.topic_interests.length > 0 ||
        result.account.usage_purposes.length > 0 ||
        result.account.political_knowledge != null;

      if (hasAccount) {
        const res = await fetch('/api/user/personalization', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(result.account),
        });
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          setError(json.error || 'Kunne ikke lagre personalisering.');
          setBusy(false);
          return;
        }
        if (shouldShowExtraPoliticalHelp(result.account.political_knowledge)) {
          setPreferences((prev) => ({ ...prev, sakTooltips: true }));
        }
      }

      if (result.anonymous && !readSignupAttributionClientFlag()) {
        await fetch('/api/signup-attribution', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(result.anonymous),
        });
        writeSignupAttributionClientFlag();
      }

      await complete({ startTour: true });
    } catch {
      setError('En feil oppstod. Prøv igjen.');
      setBusy(false);
    }
  };

  const goTo = (next: OnboardingStepId | null, dir: Direction) => {
    setDirection(dir);
    setError('');
    if (next) setStep(next);
  };

  const handlePrimaryWelcome = () => {
    goTo(nextOnboardingStepId(step), 1);
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">
        Laster…
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl">
      <FadeIn delay={0.05}>
        <div className="mb-6 text-center">
          <div className="mb-4 flex justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand/10 text-brand">
              <Sparkles className="h-8 w-8" />
            </div>
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-accent">
            Folkets Meninger
          </p>
        </div>
      </FadeIn>

      <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8">
        <OnboardingStepper current={step} />

        <div className="mt-8 overflow-hidden">
          {step !== 'profile' ? (
            <>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {current.title}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {current.description}
              </p>
            </>
          ) : null}

          <div className={step === 'profile' ? 'mt-2' : 'mt-6 min-h-[12rem]'}>
            <AnimatePresence mode="wait" initial={false}>
              {step === 'welcome' ? (
                <motion.div
                  key="welcome"
                  initial={reducedMotion ? false : { opacity: 0, x: direction * 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, x: direction * -16 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                >
                  <WelcomePanel />
                </motion.div>
              ) : null}
              {step === 'profile' ? (
                <motion.div
                  key="profile"
                  initial={reducedMotion ? false : { opacity: 0, x: direction * 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, x: direction * -16 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                >
                  <SignupProfileWizard
                    busy={busy}
                    onSkipAll={async () => complete({ startTour: true })}
                    onFinish={persistProfile}
                  />
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          {error ? (
            <p
              className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          {step === 'welcome' ? (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-6">
              <Button
                type="button"
                variant="ghost"
                size="lg"
                className="rounded-xl text-muted-foreground"
                onClick={() => void skipWizard()}
                disabled={busy}
              >
                Hopp over
              </Button>
              <Button
                type="button"
                size="lg"
                className="rounded-xl bg-brand text-brand-foreground hover:bg-brand/90"
                onClick={handlePrimaryWelcome}
                disabled={busy}
              >
                Fortsett
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function WelcomePanel() {
  return (
    <ul className="space-y-2 text-sm text-muted-foreground">
      <li className="rounded-xl border border-border bg-muted/30 px-4 py-3">
        Valgfrie spørsmål om interesser og formål knyttes til kontoen din for personalisering. Du
        kan se, endre og slette dem under Min side.
      </li>
      <li className="rounded-xl border border-border bg-muted/30 px-4 py-3">
        Svar om hvordan du fant oss, fylke og alder lagres anonymt — uten kobling til kontoen — for
        aggregert statistikk.
      </li>
      <li className="rounded-xl border border-brand/20 bg-brand/5 px-4 py-3 text-foreground">
        Til slutt får du en kort omvisning i appen
        {isAiChatEnabledPublic() ? ' (saker, varsler, søk og mer)' : ''}. Du kan hoppe over eller
        starte den på nytt fra Min side.
      </li>
    </ul>
  );
}