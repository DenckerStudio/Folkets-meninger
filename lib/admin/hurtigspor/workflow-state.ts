import type { HurtigsporPipelineState } from '@/lib/admin/hurtigspor/types';
import { HURTIGSPOR_PIPELINE_STATES } from '@/lib/admin/hurtigspor/types';

const SET = new Set<string>(HURTIGSPOR_PIPELINE_STATES);

export function isHurtigsporPipelineState(value: string): value is HurtigsporPipelineState {
  return SET.has(value);
}

export const HURTIGSPOR_TERMINAL_STATES: ReadonlySet<HurtigsporPipelineState> = new Set([
  'published',
  'stopped',
  'failed',
  'draft',
]);

export function canTransitionHurtigspor(
  from: HurtigsporPipelineState,
  to: HurtigsporPipelineState,
): boolean {
  if (from === to) return true;
  if (HURTIGSPOR_TERMINAL_STATES.has(from)) return false;
  switch (from) {
    case 'detected':
      return to === 'generated' || to === 'draft' || to === 'failed' || to === 'stopped';
    case 'generated':
      return to === 'checks_passed' || to === 'failed' || to === 'stopped';
    case 'checks_passed':
      return to === 'held' || to === 'failed' || to === 'stopped';
    case 'held':
      return to === 'published' || to === 'stopped' || to === 'failed';
    case 'draft':
    case 'published':
    case 'stopped':
    case 'failed':
      return false;
    default: {
      const _exhaustive: never = from;
      return _exhaustive;
    }
  }
}