'use client';

import { useEffect } from 'react';
import type { OfflineSakPayload } from '@/lib/pwa/offline-sak-public-content';
import { rememberOfflineSak } from '@/lib/pwa/offline-sak-store';

export function OfflineSakRecorder({ payload }: { payload: OfflineSakPayload }) {
  const { id, title, content } = payload;
  useEffect(() => {
    void rememberOfflineSak({ id, title, content });
  }, [id, title, content]);

  return null;
}