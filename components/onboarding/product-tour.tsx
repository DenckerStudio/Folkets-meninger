'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { useIsMobile } from '@/hooks/use-mobile';
import { focusFocusableRoot, useFocusTrap } from '@/hooks/use-focus-trap';
import { lockBodyScroll } from '@/lib/onboarding/body-scroll-lock';
import { computePopoverPosition } from '@/lib/onboarding/product-tour-popover-position';
import {
  readPersistedTourIndex,
  writePersistedTourIndex,
} from '@/lib/onboarding/product-tour-session';
import { queryBestTourTarget } from '@/lib/onboarding/product-tour-target';
import {
  productTourPathForStep,
  productTourSelectorForStep,
  visibleProductTourSteps,
  type ProductTourStep,
} from '@/lib/onboarding/product-tour-config';
import { PRODUCT_TOUR_QUERY } from '@/lib/onboarding/tour-constants';
import type { SignupUsagePurpose } from '@/lib/onboarding/signup-profile-config';
import { cn } from '@/lib/utils';

type Rect = { top: number; left: number; width: number; height: number };

type ProductTourProps = {
  purposes?: SignupUsagePurpose[];
  onRequestNavOpen: () => void;
  onRequestNavClose: () => void;
  onComplete: () => void;
  onSkip: () => void;
};

const PAD = 8;
const TARGET_MAX_ATTEMPTS = 45;
const TARGET_RETRY_MS = 120;

export function ProductTour({
  purposes = [],
  onRequestNavOpen,
  onRequestNavClose,
  onComplete,
  onSkip,
}: ProductTourProps) {
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const reducedMotion = usePrefersReducedMotion();
  const isMobile = useIsMobile();
  const steps = visibleProductTourSteps(purposes);
  const [index, setIndex] = useState(() => readPersistedTourIndex() ?? 0);
  const pathBase = pathname.split('?')[0];
  const [target, setTarget] = useState<Rect | null>(null);
  const [popoverSize, setPopoverSize] = useState({ width: 320, height: 200 });
  const popoverRef = useRef<HTMLDivElement>(null);
  const activeIndex =
    steps.length === 0 ? 0 : Math.min(index, Math.max(0, steps.length - 1));
  const step = steps[activeIndex];
  const finishRef = useRef(onComplete);
  const skipRef = useRef(onSkip);
  const releaseScrollRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    finishRef.current = onComplete;
    skipRef.current = onSkip;
  }, [onComplete, onSkip]);

  useEffect(() => {
    writePersistedTourIndex(index);
  }, [index]);

  const endTour = useCallback((kind: 'complete' | 'skip') => {
    releaseScrollRef.current?.();
    releaseScrollRef.current = null;
    if (kind === 'complete') finishRef.current();
    else skipRef.current();
  }, []);

  const skipCurrentStep = useCallback(() => {
    setTarget(null);
    setIndex((value) => {
      if (value >= steps.length - 1) {
        finishRef.current();
        return value;
      }
      return value + 1;
    });
  }, [steps.length]);

  useFocusTrap(true, popoverRef, () => endTour('skip'));

  const measure = useCallback(
    (current: ProductTourStep): boolean => {
      const selector = productTourSelectorForStep(current, isMobile, pathBase);
      const el = queryBestTourTarget(selector);
      if (!el) {
        setTarget(null);
        return false;
      }
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      const rect = el.getBoundingClientRect();
      setTarget({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
      return true;
    },
    [isMobile, pathBase],
  );

  useLayoutEffect(() => {
    if (!step) return;
    if (pathBase !== step.pathname) {
      router.replace(productTourPathForStep(step), { scroll: false });
      return;
    }

    onRequestNavClose();
    if (!isMobile && step.openNavOnDesktop) onRequestNavOpen();
    else onRequestNavClose();

    const delay = !isMobile && step.openNavOnDesktop ? 320 : 220;
    let attempts = 0;
    let retryTimer: number | undefined;
    let cancelled = false;
    const tryMeasure = () => {
      if (cancelled) return;
      if (measure(step)) return;
      attempts += 1;
      if (attempts < TARGET_MAX_ATTEMPTS) {
        retryTimer = window.setTimeout(tryMeasure, TARGET_RETRY_MS);
        return;
      }
      skipCurrentStep();
    };
    const startTimer = window.setTimeout(tryMeasure, delay);
    const onResize = () => {
      measure(step);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      if (retryTimer) window.clearTimeout(retryTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [
    isMobile,
    measure,
    onRequestNavClose,
    onRequestNavOpen,
    pathBase,
    router,
    skipCurrentStep,
    step,
  ]);

  useEffect(() => {
    const releaseScroll = lockBodyScroll();
    releaseScrollRef.current = releaseScroll;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') endTour('skip');
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      releaseScroll();
      if (releaseScrollRef.current === releaseScroll) {
        releaseScrollRef.current = null;
      }
    };
  }, [endTour]);

  useEffect(() => {
    if (popoverRef.current) {
      focusFocusableRoot(popoverRef.current);
    }
  }, [index, step?.id]);

  useEffect(() => {
    if (steps.length === 0) endTour('complete');
  }, [endTour, steps.length]);

  useEffect(() => {
    if (!step?.optional || target) return;
    const timer = window.setTimeout(() => skipCurrentStep(), 280);
    return () => window.clearTimeout(timer);
  }, [skipCurrentStep, step?.id, step?.optional, target]);

  if (!step) {
    return null;
  }

  const advance = () => {
    setTarget(null);
    if (activeIndex >= steps.length - 1) {
      endTour('complete');
      return;
    }
    const next = steps[activeIndex + 1];
    if (next.pathname !== pathBase) {
      setIndex((value) => value + 1);
      return;
    }
    setIndex((value) => value + 1);
  };

  const isLast = activeIndex === steps.length - 1;
  const placement =
    isMobile && step.id === 'profil'
      ? 'bottom'
      : !isMobile && step.id === 'meninger'
        ? 'top'
        : !isMobile && step.id === 'sak-innhold'
          ? 'right'
          : step.placement;
  const popoverPos = computePopoverPosition({
    target,
    size: popoverSize,
    placement,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    avoidTargetOverlap: Boolean(target),
    preferSideOnDesktop: !isMobile,
  });

  const preserveTourQuery = (path: string) => {
    if (searchParams.get(PRODUCT_TOUR_QUERY) === '1') return path;
    const sep = path.includes('?') ? '&' : '?';
    return `${path}${sep}${PRODUCT_TOUR_QUERY}=1`;
  };

  const content = (
    <div
      className="fixed inset-0 z-[90]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-tour-title"
      aria-describedby="product-tour-body"
    >
      <button
        type="button"
        className={cn(
          'absolute inset-0 cursor-default',
          target ? 'bg-transparent' : 'bg-overlay/55 dark:bg-overlay/65',
        )}
        aria-label="Lukk omvisning"
        onClick={() => endTour('skip')}
      />
      {target ? (
        <motion.div
          className="pointer-events-none absolute z-[1] rounded-xl border-2 border-brand bg-transparent shadow-[0_0_0_9999px_rgba(11,18,32,0.5)]"
          initial={reducedMotion ? false : { opacity: 0.85 }}
          animate={{ opacity: 1 }}
          style={{
            top: target.top - PAD,
            left: target.left - PAD,
            width: target.width + PAD * 2,
            height: target.height + PAD * 2,
          }}
        />
      ) : null}

      <div
        ref={popoverRef}
        className="absolute z-[91] w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-xl"
        style={{ top: popoverPos.top, left: popoverPos.left }}
        role="document"
      >
        <div className="h-1 w-full bg-brand" />
        <motion.div
          key={step.id}
          initial={reducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.2 }}
          className="px-5 py-4"
          onAnimationComplete={() => {
            const node = popoverRef.current;
            if (!node) return;
            setPopoverSize({ width: node.offsetWidth, height: node.offsetHeight });
          }}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">
            Steg {activeIndex + 1} av {steps.length}
          </p>
          <h2 id="product-tour-title" className="mt-1.5 text-lg font-bold tracking-tight text-foreground">
            {step.title}
          </h2>
          <p id="product-tour-body" className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {step.body}
          </p>
          <div
            className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={activeIndex + 1}
          >
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${((activeIndex + 1) / steps.length) * 100}%` }}
            />
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <Button type="button" variant="ghost" size="sm" className="rounded-xl" onClick={() => endTour('skip')}>
              Hopp over
            </Button>
            <div className="flex gap-2">
              {activeIndex > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  onClick={() => {
                    setTarget(null);
                    const prev = steps[activeIndex - 1];
                    if (prev.pathname !== pathBase) {
                      router.replace(preserveTourQuery(productTourPathForStep(prev)), { scroll: false });
                    }
                    setIndex((value) => value - 1);
                  }}
                >
                  Tilbake
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                className="rounded-xl bg-brand text-brand-foreground hover:bg-brand/90"
                onClick={advance}
              >
                {isLast ? 'Ferdig' : 'Neste'}
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(content, document.body);
}

