'use client';

import { useEffect, useRef } from 'react';
import { trackFormbricksAction } from '@/lib/formbricks/track-client';
import type { FormbricksActionCode } from '@/lib/formbricks/actions';

type FormbricksContentViewProps = {
  action: FormbricksActionCode;
};

/** Fire once per mount; never throws if Formbricks is unavailable. */
export function FormbricksContentView({ action }: FormbricksContentViewProps) {
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    trackFormbricksAction(action);
  }, [action]);

  return null;
}