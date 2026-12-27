'use client';

import { useSearchParams } from 'next/navigation';
import { GodkjenningReviewPane } from '@/components/admin/godkjenning-review-pane';

/** @deprecated Bruk utkastkøen på /dashboard/admin/godkjenning — beholdt for videresending. */
export function RedaksjonspultGjennomgangClient() {
  const searchParams = useSearchParams();
  const itemKey = searchParams.get('item')?.trim() ?? '';

  return <GodkjenningReviewPane itemKey={itemKey} showBackLink />;
}