'use client';

import { useEffect } from 'react';
import { trackRybbitEvent } from '@/lib/analytics/rybbit-events';

export function RybbitPoliticianView({ politicianId }: { politicianId: string }) {
  useEffect(() => {
    if (!politicianId.trim()) return;
    trackRybbitEvent('politician_view', { politician_id: politicianId.trim() });
  }, [politicianId]);
  return null;
}

export function RybbitSakView({ sakId }: { sakId: string }) {
  useEffect(() => {
    if (!sakId.trim()) return;
    trackRybbitEvent('sak_view', { sak_id: sakId.trim() });
  }, [sakId]);
  return null;
}