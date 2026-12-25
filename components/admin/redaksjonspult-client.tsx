'use client';

import { EditorialQueueSection } from '@/components/admin/editorial-queue-section';

/** @deprecated Bruk utkastkøen på godkjenning — beholdt for tester og evt. import. */
export function RedaksjonspultClient() {
  return <EditorialQueueSection typeFilter="alle" />;
}