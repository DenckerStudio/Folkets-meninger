const VISIT_AUTOMATIC_KEY = 'fm-formbricks-auto-visit-id';
const AUTOMATIC_HISTORY_KEY = 'fm-formbricks-auto-history';

export const FORMBRICKS_MAX_AUTOMATIC_SURVEYS_PER_VISIT = 1;
export const FORMBRICKS_MAX_AUTOMATIC_SURVEYS_PER_30_DAYS = 2;
export const FORMBRICKS_MIN_DAYS_BETWEEN_AUTOMATIC_SURVEYS = 14;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const FOURTEEN_DAYS_MS = FORMBRICKS_MIN_DAYS_BETWEEN_AUTOMATIC_SURVEYS * 24 * 60 * 60 * 1000;

export type FormbricksAutomaticSurveyRecord = {
  shownAt: number;
  dismissed?: boolean;
};

export type FormbricksAutomaticSurveyHistory = {
  visitId: string;
  visitShownCount: number;
  events: FormbricksAutomaticSurveyRecord[];
};

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
}

function readSessionVisitId(): string {
  if (!canUseStorage()) return 'ssr';
  try {
    let id = window.sessionStorage.getItem(VISIT_AUTOMATIC_KEY);
    if (!id) {
      id = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
      window.sessionStorage.setItem(VISIT_AUTOMATIC_KEY, id);
    }
    return id;
  } catch {
    return 'memory';
  }
}

export function emptyAutomaticSurveyHistory(now = Date.now()): FormbricksAutomaticSurveyHistory {
  return {
    visitId: readSessionVisitId(),
    visitShownCount: 0,
    events: [],
  };
}

export function readAutomaticSurveyHistory(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): FormbricksAutomaticSurveyHistory {
  const visitId = readSessionVisitId();
  if (!storage) {
    return { visitId, visitShownCount: 0, events: [] };
  }
  try {
    const raw = storage.getItem(AUTOMATIC_HISTORY_KEY);
    if (!raw) {
      return { visitId, visitShownCount: 0, events: [] };
    }
    const parsed = JSON.parse(raw) as Partial<FormbricksAutomaticSurveyHistory>;
    const events = Array.isArray(parsed.events)
      ? parsed.events.filter(
          (row): row is FormbricksAutomaticSurveyRecord =>
            Boolean(row) &&
            typeof row === 'object' &&
            typeof (row as FormbricksAutomaticSurveyRecord).shownAt === 'number',
        )
      : [];
    const sameVisit = parsed.visitId === visitId;
    return {
      visitId,
      visitShownCount: sameVisit && typeof parsed.visitShownCount === 'number' ? parsed.visitShownCount : 0,
      events,
    };
  } catch {
    return { visitId, visitShownCount: 0, events: [] };
  }
}

export function writeAutomaticSurveyHistory(
  history: FormbricksAutomaticSurveyHistory,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(AUTOMATIC_HISTORY_KEY, JSON.stringify(history));
  } catch {
    // ignore
  }
}

export type AutomaticSurveyCapReason =
  | 'ok'
  | 'visit_cap'
  | 'monthly_cap'
  | 'spacing';

export type AutomaticSurveyCapResult = {
  allowed: boolean;
  reason: AutomaticSurveyCapReason;
};

export function evaluateAutomaticSurveyCaps(
  history: FormbricksAutomaticSurveyHistory,
  now = Date.now(),
): AutomaticSurveyCapResult {
  if (history.visitShownCount >= FORMBRICKS_MAX_AUTOMATIC_SURVEYS_PER_VISIT) {
    return { allowed: false, reason: 'visit_cap' };
  }

  const recent = history.events.filter((event) => now - event.shownAt <= THIRTY_DAYS_MS);
  if (recent.length >= FORMBRICKS_MAX_AUTOMATIC_SURVEYS_PER_30_DAYS) {
    return { allowed: false, reason: 'monthly_cap' };
  }

  const last = history.events.reduce<number | null>((max, event) => {
    if (max === null || event.shownAt > max) return event.shownAt;
    return max;
  }, null);
  if (last !== null && now - last < FOURTEEN_DAYS_MS) {
    return { allowed: false, reason: 'spacing' };
  }

  return { allowed: true, reason: 'ok' };
}

export function canShowAutomaticFormbricksSurvey(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
  now = Date.now(),
): AutomaticSurveyCapResult {
  const history = readAutomaticSurveyHistory(storage);
  return evaluateAutomaticSurveyCaps(history, now);
}

export function recordAutomaticFormbricksSurveyShown(
  options?: { dismissed?: boolean },
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
  now = Date.now(),
): FormbricksAutomaticSurveyHistory {
  const history = readAutomaticSurveyHistory(storage);
  const next: FormbricksAutomaticSurveyHistory = {
    visitId: history.visitId,
    visitShownCount: history.visitShownCount + 1,
    events: [...history.events, { shownAt: now, dismissed: options?.dismissed === true }].slice(-20),
  };
  writeAutomaticSurveyHistory(next, storage);
  return next;
}

export function recordAutomaticFormbricksSurveyDismissed(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
  now = Date.now(),
): void {
  const history = readAutomaticSurveyHistory(storage);
  const events = [...history.events];
  const last = events[events.length - 1];
  if (last && now - last.shownAt < 60_000) {
    events[events.length - 1] = { ...last, dismissed: true };
  } else {
    events.push({ shownAt: now, dismissed: true });
  }
  writeAutomaticSurveyHistory(
    {
      visitId: history.visitId,
      visitShownCount: history.visitShownCount,
      events: events.slice(-20),
    },
    storage,
  );
}