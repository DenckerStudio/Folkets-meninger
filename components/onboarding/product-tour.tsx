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
  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState<Rect | null>(null);
  const [popoverSize, setPopoverSize] = useState({ width: 320, height: 200 });
  const popoverRef = useRef<HTMLDivElement>(null);
  const step = steps[index];
  const finishRef = useRef(onComplete);
  const skipRef = useRef(onSkip);
  const releaseScrollRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    finishRef.current = onComplete;
    skipRef.current = onSkip;
  }, [onComplete, onSkip]);

  const endTour = useCallback((kind: 'complete' | 'skip') => {
    releaseScrollRef.current?.();
    releaseScrollRef.current = null;
    if (kind === 'complete') finishRef.current();
    else skipRef.current();
  }, []);

  useFocusTrap(true, popoverRef, () => endTour('skip'));

  const measure = useCallback(
    (current: ProductTourStep): boolean => {
      const selector = productTourSelectorForStep(current, isMobile);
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
    [isMobile],
  );

  useLayoutEffect(() => {
    if (!step) return;
    if (pathname !== step.pathname) {
      router.replace(productTourPathForStep(step), { scroll: false });
      return;
    }

    onRequestNavClose();
    if (!isMobile && step.openNavOnDesktop) onRequestNavOpen();
    else onRequestNavClose();

    const delay = !isMobile && step.openNavOnDesktop ? 320 : 180;
    let attempts = 0;
    let retryTimer: number | undefined;
    const tryMeasure = () => {
      if (measure(step)) return;
      attempts += 1;
      if (attempts < 25) {
        retryTimer = window.setTimeout(tryMeasure, 120);
      }
    };
    const startTimer = window.setTimeout(tryMeasure, delay);
    const onResize = () => {
      measure(step);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.clearTimeout(startTimer);
      if (retryTimer) window.clearTimeout(retryTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [isMobile, measure, onRequestNavClose, onRequestNavOpen, pathname, router, step]);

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
    const timer = window.setTimeout(() => {
      setIndex((value) => {
        if (value >= steps.length - 1) {
          endTour('complete');
          return value;
        }
        return value + 1;
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [endTour, step?.id, step?.optional, steps.length, target]);

  if (!step) {
    return null;
  }

  const advance = () => {
    if (index >= steps.length - 1) {
      endTour('complete');
      return;
    }
    const next = steps[index + 1];
    if (next.pathname !== pathname) {
      setIndex((value) => value + 1);
      return;
    }
    setIndex((value) => value + 1);
  };

  const isLast = index === steps.length - 1;
  const placement =
    isMobile && step.id === 'profil'
      ? 'bottom'
      : !isMobile && step.id === 'meninger'
        ? 'top'
        : step.placement;
  const popoverPos = positionPopover(
    target,
    popoverSize,
    placement,
    isMobile || step.id === 'meninger',
  );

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
            Steg {index + 1} av {steps.length}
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
            aria-valuenow={index + 1}
          >
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${((index + 1) / steps.length) * 100}%` }}
            />
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <Button type="button" variant="ghost" size="sm" className="rounded-xl" onClick={() => endTour('skip')}>
              Hopp over
            </Button>
            <div className="flex gap-2">
              {index > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  onClick={() => {
                    const prev = steps[index - 1];
                    if (prev.pathname !== pathname) {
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

function rectsOverlap(
  a: { top: number; left: number; width: number; height: number },
  b: { top: number; left: number; width: number; height: number },
): boolean {
  return !(
    a.left + a.width < b.left ||
    b.left + b.width < a.left ||
    a.top + a.height < b.top ||
    b.top + b.height < a.top
  );
}

function positionPopover(
  target: Rect | null,
  size: { width: number; height: number },
  placement: ProductTourStep['placement'],
  avoidTargetOverlap: boolean,
): { top: number; left: number } {
  const margin = 16;
  const vw = typeof window === 'undefined' ? 1200 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight;

  if (!target) {
    return {
      top: Math.max(margin, (vh - size.height) / 2),
      left: Math.max(margin, (vw - size.width) / 2),
    };
  }

  let top = target.top;
  let left = target.left;

  switch (placement) {
    case 'right':
      top = target.top;
      left = target.left + target.width + 16;
      break;
    case 'left':
      top = target.top;
      left = target.left - size.width - 16;
      break;
    case 'bottom':
      top = target.top + target.height + 16;
      left = target.left + target.width / 2 - size.width / 2;
      break;
    case 'top':
      top = target.top - size.height - 16;
      left = target.left + target.width / 2 - size.width / 2;
      break;
    default: {
      const exhaustive: never = placement;
      throw new Error(`Unknown tour placement: ${exhaustive}`);
    }
  }

  top = Math.min(Math.max(margin, top), vh - size.height - margin);
  left = Math.min(Math.max(margin, left), vw - size.width - margin);

  const popRect = { top, left, width: size.width, height: size.height };
  if (avoidTargetOverlap && target && rectsOverlap(popRect, target)) {
    const above = target.top - size.height - margin;
    if (above >= margin) {
      top = above;
    } else {
      top = Math.min(vh - size.height - margin, target.top + target.height + margin * 2);
    }
    left = Math.max(margin, Math.min(vw - size.width - margin, (vw - size.width) / 2));
  }

  return { top, left };
}
