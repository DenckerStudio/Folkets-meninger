'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { FORMBRICKS_ACTION_BLOGG_READ } from '@/lib/formbricks/actions';
import { trackFormbricksReadCompleteAction } from '@/lib/formbricks/track-client';

const MIN_READ_MS = 30_000;

type Props = {
  articleEndRef: RefObject<HTMLElement | null>;
};

/** Fyr blogg_read én gang når leseren har vært på siden ≥30 s og artikkelens slutt har vært synlig. */
export function FormbricksBlogReadTracker({ articleEndRef }: Props) {
  const [dwellOk, setDwellOk] = useState(false);
  const [endVisible, setEndVisible] = useState(false);
  const fired = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDwellOk(true), MIN_READ_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const target = articleEndRef.current;
    if (!target) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio > 0.2);
        setEndVisible(visible);
      },
      { root: null, threshold: [0, 0.2, 0.5, 1] },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [articleEndRef]);

  useEffect(() => {
    if (fired.current || !dwellOk || !endVisible) return;
    fired.current = true;
    trackFormbricksReadCompleteAction(FORMBRICKS_ACTION_BLOGG_READ);
  }, [dwellOk, endVisible]);

  return null;
}