'use client';

import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';

const AiSummary = dynamic(() => import('@/app/dashboard/sak/[id]/ai-summary'), {
  ssr: false,
  loading: () => null,
});

export function SakAiSummaryDeferred(props: ComponentProps<typeof AiSummary>) {
  return <AiSummary {...props} />;
}