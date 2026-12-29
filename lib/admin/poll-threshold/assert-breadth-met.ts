import type { PollThresholdCriterionResult } from '@/lib/polls/threshold/types';
import { resolvePollThresholdConfig } from '@/lib/polls/threshold/config';

export function pollThresholdBreadthGateMessage(
  criteria: PollThresholdCriterionResult[],
): string | null {
  const config = resolvePollThresholdConfig();
  const breadth = criteria.find((c) => c.id === 'breadth');
  if (!breadth) {
    return 'Mangler vurdering av breddekravet for kandidaten.';
  }
  if (breadth.status === 'missing_data') {
    return 'Breddekravet kan ikke vurderes ennå — vent på flere kilder eller tråder.';
  }
  if (breadth.status !== 'met') {
    const count =
      typeof breadth.value === 'number' ? breadth.value : Number(breadth.value ?? 0) || 0;
    return `Breddekravet er ikke oppfylt (${count} av minst ${config.minDistinctSources} kilder eller tråder siste ${config.breadthWindowDays} dager).`;
  }
  return null;
}