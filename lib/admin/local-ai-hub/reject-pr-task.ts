import { LOCAL_AI_LABEL_TITLES } from '@/lib/admin/local-ai-hub/labels';

export type RejectLocalAiPrTaskLike = {
  labels?: { id: number; title: string }[];
};

function taskHasLabel(task: RejectLocalAiPrTaskLike, title: string): boolean {
  return (task.labels ?? []).some((l) => l.title === title);
}

function replaceLabelOnTask(
  task: RejectLocalAiPrTaskLike,
  fromTitle: string,
  toLabelId: number,
): number[] {
  const keep = new Set<number>();
  for (const l of task.labels ?? []) {
    if (l.title === fromTitle) continue;
    keep.add(l.id);
  }
  keep.add(toLabelId);
  return [...keep];
}

export type RejectLocalAiPrDeps = {
  findTask: (taskId: number) => RejectLocalAiPrTaskLike | undefined;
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

  const nextIds = replaceLabelOnTask(task, LOCAL_AI_LABEL_TITLES.pr, avvistId);
  const bulk = await deps.setLabels(taskId, nextIds);
  if (!bulk.ok) {
    return { ok: false, error: bulk.error, phase: 'vikunja' };
  }

  return { ok: true };
}