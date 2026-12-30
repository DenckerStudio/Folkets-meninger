'use client';

import { useEffect } from 'react';
import {
  clearFormbricksSuppression,
  setFormbricksSuppression,
  type FormbricksSuppressionReason,
} from '@/lib/formbricks/suppression';

export function useFormbricksTransientSuppression(
  reason: FormbricksSuppressionReason,
  active: boolean,
): void {
  useEffect(() => {
    if (active) {
      setFormbricksSuppression({ [reason]: true });
      return () => clearFormbricksSuppression(reason);
    }
    clearFormbricksSuppression(reason);
    return undefined;
  }, [reason, active]);
}