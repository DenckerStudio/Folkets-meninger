import type { SakVotering } from '@/lib/alignment/types';
import type { SakVedtakContext } from '@/lib/alignment/sak-vedtak';
import type { SakTreatmentStatus } from '@/lib/sak-status';
import { loadStemmekartBundle } from '@/lib/sak/stemmekart.server';
import { StemmekartPanel } from '@/components/sak/stemmekart-panel';

export async function StemmekartSection({
  voteringer,
  sakVedtak,
  treatmentStatus,
}: {
  voteringer: readonly SakVotering[];
  sakVedtak: SakVedtakContext;
  treatmentStatus: SakTreatmentStatus;
}) {
  const bundle = await loadStemmekartBundle({
    voteringer: [...voteringer],
    sakVedtak,
    treatmentStatus,
  });

  return <StemmekartPanel bundle={bundle} />;
}