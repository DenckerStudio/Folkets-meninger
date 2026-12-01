import type { VikunjaTask } from '@/lib/admin/local-ai-hub/vikunja-client';
import type { LocalAiFinishedRow } from '@/lib/admin/local-ai-hub/overview-types';

/** Vikunja-oppgave som fortsatt er åpen (ikke markert ferdig). */
export function isOpenVikunjaTask(task: VikunjaTask): boolean {
  return !task.done;
}

/** Rad med tilknyttet PR som ikke lenger er aktiv i GitHub. */
export function isInactiveLinkedPullRow(row: LocalAiFinishedRow): boolean {
  return !row.failed && row.pr !== null && (row.pr.merged || row.pr.state !== 'open');
}

/**
 * Skal en beriket «ferdig»-rad vises i oversikten?
 * Feilede kjøringer uten merget PR vises; PR-rader krever åpen, ikke-merget PR.
 */
export function shouldIncludeFinishedOverviewRow(row: LocalAiFinishedRow): boolean {
  if (row.failed) {
    return row.pr === null || !row.pr.merged;
  }
  if (!row.pr) {
    return true;
  }
  return !row.pr.merged && row.pr.state === 'open';
}