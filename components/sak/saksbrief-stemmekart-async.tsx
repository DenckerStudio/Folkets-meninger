import type { SakVedtakContext } from '@/lib/alignment/sak-vedtak';
import type { SakTreatmentStatus } from '@/lib/sak-status';
import { fetchSakVoteringer } from '@/lib/stortinget-voteringer';
import { StemmekartSection } from '@/components/sak/stemmekart-section';

/** Streamed stemmekart — voteringshenting blokkerer ikke sak-sidens LCP-flate. */
export async function SaksbriefStemmekartAsync({
  sakId,
  sakVedtak,
  treatmentStatus,
}: {
  sakId: string;
  sakVedtak: SakVedtakContext;
  treatmentStatus: SakTreatmentStatus;
}) {
  const voteringer = await fetchSakVoteringer(sakId);
  return (
    <StemmekartSection
      voteringer={voteringer}
      sakVedtak={sakVedtak}
      treatmentStatus={treatmentStatus}
    />
  );
}