import { osloCalendarDayKey } from '@/lib/format/date';
import { isQuietHoursOslo } from '@/lib/admin/hurtigspor/quiet-hours';
import { publishingBlockedByShadowOrKill } from '@/lib/admin/hurtigspor/state-machine';
import type { HurtigsporSettingsRow } from '@/lib/admin/hurtigspor/types';

export function osloTodayDateString(nowMs: number): string {
  return osloCalendarDayKey(nowMs);
}

export function isPublishedOnOsloDay(publishedAtIso: string, nowMs: number): boolean {
  return osloCalendarDayKey(publishedAtIso) === osloCalendarDayKey(nowMs);
}

export function publishTickBlocked(params: {
  settings: HurtigsporSettingsRow;
  stopRequested: boolean;
  nowMs: number;
  publishedTodayOslo: number;
}): string | null {
  if (params.stopRequested) return 'stop_requested';
  if (publishingBlockedByShadowOrKill(params.settings)) {
    return params.settings.killSwitch ? 'kill_switch' : 'shadow_mode';
  }
  if (isQuietHoursOslo(params.nowMs, params.settings.quietStartLocal, params.settings.quietEndLocal)) {
    return 'quiet_hours';
  }
  if (params.settings.dailyCap <= 0 || params.publishedTodayOslo >= params.settings.dailyCap) {
    return 'daily_cap';
  }
  return null;
}