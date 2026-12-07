'use client';

import { useEffect, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { shouldLoadLandingScrollAnimations } from '@/lib/client/heavy-visual-eligibility';

function scheduleIdleWork(work: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(work, { timeout: 2500 });
    return () => window.cancelIdleCallback(id);
  }
  const timer = setTimeout(work, 1);
  return () => clearTimeout(timer);
}

const landingShellClass = 'relative min-w-0 overflow-x-hidden';

export function LandingExperience({ children }: { children: ReactNode }) {
  const reducedMotion = usePrefersReducedMotion();
  const [AnimatedShell, setAnimatedShell] = useState<ComponentType<{ children: ReactNode }> | null>(
    null,
  );
  const eligible = shouldLoadLandingScrollAnimations(reducedMotion);

  useEffect(() => {
    if (!eligible) return;

    return scheduleIdleWork(() => {
      void import('@/components/landing-experience-animated').then((mod) => {
        setAnimatedShell(() => mod.LandingExperienceAnimated);
      });
    });
  }, [eligible]);

  if (eligible && AnimatedShell) {
    return <AnimatedShell>{children}</AnimatedShell>;
  }

  return <div className={landingShellClass}>{children}</div>;
}