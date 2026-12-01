import 'server-only';

import { LOCAL_AI_LABEL_TITLES } from '@/lib/admin/local-ai-hub/labels';
import {
  replaceLabelOnTask,
  taskHasLabel,
  type VikunjaTask,
} from '@/lib/admin/local-ai-hub/vikunja-client';

export type RejectLocalAiPrDeps = {
  findTask: (taskId: number) => VikunjaTask | undefined;
  labelIdFor: (title: string) => number | undefined;
  closePull: (input: { number: number }) => Promise<{ ok: true } | { ok: false; error: string }>;
  setLabels: (taskId: number, labelIds: number[]) => Promise<{ ok: true } | { ok: false; error: string }>;
};

export type RejectLocalAiPrResult =
  | { ok: true }
  | { ok: false; error: string; phase?: 'validation' | 'github' | 'vikunja' };

export async function rejectLocalAiPrTask(
  taskId: number,
  pullNumber: number | null,
  deps: RejectLocalAiPrDeps,
): Promise<RejectLocalAiPrResult> {
  const task = deps.findTask(taskId);
  if (!task || !taskHasLabel(task, LOCAL_AI_LABEL_TITLES.pr)) {
    return { ok: false, error: 'Oppgaven finnes ikke eller har ikke etiketten lokal-ai-pr', phase: 'validation' };
  }
  if (pullNumber === null) {
    return { ok: false, error: 'Fant ingen pull request å lukke', phase: 'validation' };
  }

  const avvistId = deps.labelIdFor(LOCAL_AI_LABEL_TITLES.avvist);
  if (!avvistId) {
    return {
      ok: false,
      error: `Mangler Vikunja-etikett «${LOCAL_AI_LABEL_TITLES.avvist}»`,
      phase: 'validation',
    };
  }

  const closed = await deps.closePull({ number: pullNumber });
  if (!closed.ok) {
    return { ok: false, error: closed.error, phase: 'github' };
  }

  const labelMap = new Map<string, number>();
  labelMap.set(LOCAL_AI_LABEL_TITLES.avvist, avvistId);
  const nextIds = replaceLabelOnTask(task, LOCAL_AI_LABEL_TITLES.pr, avvistId, labelMap);
  const bulk = await deps.setLabels(taskId, nextIds);
  if (!bulk.ok) {
    return { ok: false, error: bulk.error, phase: 'vikunja' };
  }

  return { ok: true };
}