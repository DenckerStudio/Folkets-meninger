import {
  canTransitionHurtigspor,
  HURTIGSPOR_TERMINAL_STATES,
} from '@/lib/admin/hurtigspor/workflow-state';
import type { HurtigsporPipelineState } from '@/lib/admin/hurtigspor/types';
import { isQuietHoursOslo, nextOutsideQuietHoursOslo } from '@/lib/admin/hurtigspor/quiet-hours';

export type StateLogEntry = {
  at: string;
  from: HurtigsporPipelineState;
  to: HurtigsporPipelineState;
  note?: string;
};

export function appendStateLog(
  log: StateLogEntry[],
  entry: StateLogEntry,
): StateLogEntry[] {
  return [...log, entry];
}

export function computeHeldUntilMs(params: {
  nowMs: number;
  holdMinutes: number;
  quietStart: string;
  quietEnd: string;
}): number {
  const afterHold = params.nowMs + params.holdMinutes * 60_000;
  return nextOutsideQuietHoursOslo(afterHold, params.quietStart, params.quietEnd);
}

export function shouldReleaseHeldItem(params: {
  pipelineState: HurtigsporPipelineState;
  heldUntilIso: string | null;
  stopRequested: boolean;
  nowMs: number;
}): 'wait' | 'stop' | 'publish' {
  if (params.pipelineState !== 'held') return 'wait';
  if (params.stopRequested) return 'stop';
  if (!params.heldUntilIso) return 'wait';
  const heldMs = Date.parse(params.heldUntilIso);
  if (!Number.isFinite(heldMs)) return 'wait';
  if (params.nowMs < heldMs) return 'wait';
  return 'publish';
}

export function assertTransition(
  from: HurtigsporPipelineState,
  to: HurtigsporPipelineState,
): void {
  if (!canTransitionHurtigspor(from, to)) {
    throw new Error(`Ugyldig hurtigspor-overgang: ${from} → ${to}`);
  }
}

export function isTerminalState(state: HurtigsporPipelineState): boolean {
  return HURTIGSPOR_TERMINAL_STATES.has(state);
}

export function publishingBlockedByShadowOrKill(params: {
  shadowMode: boolean;
  killSwitch: boolean;
}): boolean {
  return params.shadowMode || params.killSwitch;
}

export function respectDailyCap(publishedToday: number, dailyCap: number): boolean {
  if (dailyCap <= 0) return false;
  return publishedToday < dailyCap;
}

export function holdBlockedByQuietHours(
  nowMs: number,
  quietStart: string,
  quietEnd: string,
): boolean {
  return isQuietHoursOslo(nowMs, quietStart, quietEnd);
}