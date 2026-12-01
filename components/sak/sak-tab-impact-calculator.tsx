'use client';

import dynamic from 'next/dynamic';

const ImpactCalculator = dynamic(
  () => import('@/components/sak/impact-calculator').then((m) => m.ImpactCalculator),
  { ssr: false, loading: () => null },
);

export function SakTabImpactCalculator(props: {
  sakId: string;
  sakTitle: string;
  sakSummary: string;
}) {
  return <ImpactCalculator {...props} />;
}