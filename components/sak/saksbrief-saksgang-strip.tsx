import type { StortingetSakDetail } from '@/lib/stortinget';
import type { SakTreatmentStatus } from '@/lib/sak-status';
import { deriveSaksgangCompactTimeline } from '@/lib/saker/saksgang-stage';
import { SaksgangCompactTimelineView } from '@/components/sak/saksgang-compact-timeline';

export function SaksbriefSaksgangStrip({
  detail,
  treatmentStatus,
  hasVoteringer,
  className,
}: {
  detail: Pick<
    StortingetSakDetail,
    'ferdigbehandlet' | 'innstillingstekst' | 'kortvedtak' | 'vedtakstekst' | 'henvisning' | 'saksgang'
  > | null;
  treatmentStatus: SakTreatmentStatus;
  hasVoteringer?: boolean;
  className?: string;
}) {
  const timeline = deriveSaksgangCompactTimeline({
    detail,
    treatmentStatus,
    hasVoteringer,
  });

  return <SaksgangCompactTimelineView timeline={timeline} className={className} />;
}