import {
  formatDateTime,
  formatLongDate,
  osloCalendarDayNumber,
  POLL_DEADLINE_DATETIME_OPTIONS,
} from '@/lib/format/date';

export type StortingetHoringSakInfo = {
  sak_id?: number;
  sak_tittel?: string;
  sak_korttittel?: string;
  sak_henvisning?: string;
  sak_publikasjon?: string;
};

export type StortingetHoringTidspunkt = {
  sted?: string;
  tidspunkt?: string;
};

export type StortingetHoring = {
  id: string;
  horing_status?: string;
  komite?: { navn?: string; id?: string };
  horing_sak_info_liste?: StortingetHoringSakInfo[];
  innspillsfrist?: string;
  anmodningsfrist_dato_tid?: string;
  soknadfrist_dato?: string;
  start_dato?: string;
  skriftlig?: boolean;
  status_info_tekst?: string;
  horingstidspunkt_liste?: StortingetHoringTidspunkt[];
};

/** .NET DateTime.MinValue used by Stortinget when no date is set. */
export const STORTINGET_MIN_DATE_MS = -62_135_596_800_000;

export type HoringStatusKind = 'open' | 'planned' | 'held' | 'cancelled';

function isPlausibleHoringYear(year: number): boolean {
  return year >= 1990 && year <= 2100;
}

export function parseStortingetDate(raw: string | undefined): Date | null {
  if (!raw?.trim()) return null;

  const dotnetMatch = raw.match(/\/Date\((-?\d+)(?:[+-]\d+)?\)\//);
  if (dotnetMatch) {
    const ms = Number.parseInt(dotnetMatch[1], 10);
    if (Number.isNaN(ms) || ms <= STORTINGET_MIN_DATE_MS) return null;
    const date = new Date(ms);
    if (Number.isNaN(date.getTime()) || !isPlausibleHoringYear(date.getFullYear())) return null;
    return date;
  }

  if (/^01\.01\.0001/.test(raw.trim())) return null;

  const d = new Date(raw);
  if (Number.isNaN(d.getTime()) || !isPlausibleHoringYear(d.getFullYear())) return null;
  return d;
}

export function formatDateNb(date: Date): string {
  return formatLongDate(date);
}

export function formatStortingetDate(raw: string | undefined): string | null {
  const date = parseStortingetDate(raw);
  if (!date) return null;
  return formatDateNb(date);
}

export function formatStortingetDateTime(raw: string | undefined): string | null {
  const date = parseStortingetDate(raw);
  if (!date) return null;
  return formatDateTime(date, POLL_DEADLINE_DATETIME_OPTIONS);
}

export async function fetchStortingetHoringerLive(options?: { requireList?: boolean }): Promise<StortingetHoring[]> {
  const res = await fetch('https://data.stortinget.no/eksport/horinger?format=json', {
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error('Failed to fetch høringer');
  const data = await res.json();
  if (options?.requireList && (!Array.isArray(data?.horinger_liste) || data.horinger_liste.some((row: unknown) => !row || typeof row !== 'object' || !('id' in row) || row.id == null))) {
    throw new Error('Høringslisten mangler eller er ugyldig');
  }
  return (data.horinger_liste ?? []) as StortingetHoring[];
}

const DEFAULT_HEARING_SESSIONS = ['2023-2024', '2024-2025', '2025-2026', '2026-2027'] as const;

export async function fetchStortingetHoringerForSessionForVerification(
  sessionId: string,
): Promise<StortingetHoring[]> {
  const url = `https://data.stortinget.no/eksport/horinger?sesjonid=${encodeURIComponent(sessionId)}&format=json`;
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(60_000) });
  if (!res.ok) return [];
  const data = (await res.json()) as { horinger_liste?: StortingetHoring[] };
  return data.horinger_liste ?? [];
}

export async function fetchStortingetHoringerForSession(sessionId: string): Promise<StortingetHoring[]> {
  const url = `https://data.stortinget.no/eksport/horinger?sesjonid=${encodeURIComponent(sessionId)}&format=json`;
  const res = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) return [];
  const data = (await res.json()) as { horinger_liste?: StortingetHoring[] };
  return data.horinger_liste ?? [];
}

/** Merge høringer from several sessions (first session wins on duplicate ids). */
export async function fetchStortingetHoringerForSessions(
  sessionIds: string[] = [...DEFAULT_HEARING_SESSIONS],
): Promise<StortingetHoring[]> {
  const byId = new Map<string, StortingetHoring>();
  for (const sessionId of sessionIds) {
    const list = await fetchStortingetHoringerForSession(sessionId);
    for (const hearing of list) {
      const id = String(hearing.id);
      if (!byId.has(id)) byId.set(id, hearing);
    }
  }
  return [...byId.values()];
}

export async function fetchStortingetHoringer(options?: { requireList?: boolean }): Promise<StortingetHoring[]> {
  // Dynamic import avoids pulling Supabase into unit tests that only need date helpers.
  const { loadStortingetHearingsFromDb } = await import('@/lib/stortinget-hearing-db');
  const cached = await loadStortingetHearingsFromDb();
  if (cached && cached.length > 0) return cached;
  return fetchStortingetHoringerLive(options);
}

/** Kun høringer knyttet til en sak — unngår å laste hele høringscachen på sak-siden. */
export async function fetchStortingetHoringerForSak(sakId: string): Promise<StortingetHoring[]> {
  const id = sakId.trim();
  if (!id) return [];

  const { loadStortingetHearingsForSakFromDb } = await import('@/lib/stortinget-hearing-db');
  const fromDb = await loadStortingetHearingsForSakFromDb(id);
  if (fromDb != null) {
    return findHoringerForSak(fromDb, id);
  }

  const all = await fetchStortingetHoringer();
  return findHoringerForSak(all, id);
}

export async function fetchStortingetHoringById(id: string): Promise<StortingetHoring | null> {
  const { loadStortingetHearingByIdFromDb } = await import('@/lib/stortinget-hearing-db');
  const cached = await loadStortingetHearingByIdFromDb(id);
  if (cached) return cached;
  const list = await fetchStortingetHoringerLive();
  return list.find((h) => String(h.id) === String(id)) ?? null;
}

export type StortingetHoringFetchResult =
  | { ok: true; hearing: StortingetHoring }
  | { ok: false; kind: 'upstream' | 'not_found'; error?: string };

/** Fresh høring for blog post-update verification (session exports, no DB/ISR cache). */
export async function fetchStortingetHoringerForSessionsForVerification(
  sessionIds: string[] = [...DEFAULT_HEARING_SESSIONS],
): Promise<StortingetHoring[]> {
  const byId = new Map<string, StortingetHoring>();
  for (const sessionId of sessionIds) {
    const list = await fetchStortingetHoringerForSessionForVerification(sessionId);
    for (const hearing of list) {
      const key = String(hearing.id);
      if (!byId.has(key)) byId.set(key, hearing);
    }
  }
  return [...byId.values()];
}

export async function fetchStortingetHoringByIdForVerification(
  id: string,
): Promise<StortingetHoringFetchResult> {
  try {
    const list = await fetchStortingetHoringerForSessionsForVerification();
    const hearing = list.find((h) => String(h.id) === String(id));
    if (!hearing) {
      return { ok: false, kind: 'not_found', error: 'Fant ikke høring' };
    }
    return { ok: true, hearing };
  } catch (error) {
    return {
      ok: false,
      kind: 'upstream',
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function getHoringTitle(hearing: StortingetHoring): string {
  const sak = hearing.horing_sak_info_liste?.[0];
  return sak?.sak_tittel || sak?.sak_korttittel || 'Høring uten tittel';
}

export function getHoringSubtitle(hearing: StortingetHoring): string | null {
  const sak = hearing.horing_sak_info_liste?.[0];
  return sak?.sak_henvisning?.trim() || sak?.sak_korttittel?.trim() || null;
}

export function getHoringInnspillDeadline(hearing: StortingetHoring): Date | null {
  return parseStortingetDate(hearing.innspillsfrist) ?? parseStortingetDate(hearing.anmodningsfrist_dato_tid);
}

export function getHoringApplicationDeadline(hearing: StortingetHoring): Date | null {
  return parseStortingetDate(hearing.soknadfrist_dato);
}

export function getHoringStartDate(hearing: StortingetHoring): Date | null {
  const sessionDates = (hearing.horingstidspunkt_liste ?? [])
    .map((tp) => parseStortingetDate(tp.tidspunkt))
    .filter((d): d is Date => d != null)
    .sort((a, b) => a.getTime() - b.getTime());

  if (sessionDates.length > 0) return sessionDates[0];
  return parseStortingetDate(hearing.start_dato);
}

export function getHoringStatusKind(hearing: StortingetHoring, now = new Date()): HoringStatusKind {
  if (hearing.horing_status === 'Avlyst') return 'cancelled';
  if (hearing.horing_status === 'Avholdt') return 'held';
  if (hearing.horing_status === 'Planlagt') return 'planned';
  if (hearing.horing_status === 'Aktiv') {
    const deadline = getHoringInnspillDeadline(hearing);
    if (!deadline) return 'open';
    return deadline > now ? 'open' : 'held';
  }

  const deadline = getHoringInnspillDeadline(hearing);
  if (deadline && deadline <= now) return 'held';
  if (deadline && deadline > now) return 'open';
  return 'held';
}

export function isHoringOpen(hearing: StortingetHoring, now = new Date()): boolean {
  return getHoringStatusKind(hearing, now) === 'open';
}

export function getHoringStatusLabel(hearing: StortingetHoring): string {
  const kind = getHoringStatusKind(hearing);
  switch (kind) {
    case 'open':
      return 'Åpen for innspill';
    case 'planned':
      return 'Planlagt';
    case 'cancelled':
      return 'Avlyst';
    case 'held':
      return hearing.horing_status === 'Avholdt' ? 'Avholdt' : 'Frist utløpt';
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

export function getHoringStatusBadgeClass(kind: HoringStatusKind): string {
  switch (kind) {
    case 'open':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200';
    case 'planned':
      return 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200';
    case 'cancelled':
      return 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200';
    case 'held':
      return 'bg-muted text-muted-foreground';
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

/** Whole calendar days (in Europe/Oslo) until the deadline. Today = 0. */
export function getDaysUntilHoringDeadline(hearing: StortingetHoring): number | null {
  const deadline = getHoringInnspillDeadline(hearing);
  if (!deadline) return null;
  return osloCalendarDayNumber(deadline) - osloCalendarDayNumber(new Date());
}

export function formatInnspillFristFromDays(days: number | null): string | null {
  if (days == null) return null;
  if (days < 0) return 'Fristen har gått ut';
  if (days === 0) return 'Frist i dag';
  if (days === 1) return 'Frist i morgen';
  return `Frist om ${days} dager`;
}

/** Short relative label for innspillsfrist on dashboard høring pages (Europe/Oslo). */
export function formatHoringInnspillFristLabel(hearing: StortingetHoring): string | null {
  const deadline = getHoringInnspillDeadline(hearing);
  if (!deadline) return null;
  return formatInnspillFristFromDays(getDaysUntilHoringDeadline(hearing));
}

export function isHoringInnspillDeadlineWithinDays(
  hearing: StortingetHoring,
  withinDays: number,
): boolean {
  if (!isHoringOpen(hearing)) return false;
  const days = getDaysUntilHoringDeadline(hearing);
  return days != null && days >= 0 && days <= withinDays;
}

type InnspillDeadlineSortBucket = 0 | 1 | 2;

/** Upcoming deadlines first (asc), then missing deadline, then expired (asc). */
function innspillDeadlineSortBucket(hearing: StortingetHoring): InnspillDeadlineSortBucket {
  const deadline = getHoringInnspillDeadline(hearing);
  if (!deadline) return 1;
  const days = getDaysUntilHoringDeadline(hearing);
  if (days != null && days < 0) return 2;
  return 0;
}

function innspillDeadlineSortTime(hearing: StortingetHoring): number {
  return getHoringInnspillDeadline(hearing)?.getTime() ?? Number.MAX_SAFE_INTEGER;
}

export function compareHoringerByInnspillDeadline(
  a: StortingetHoring,
  b: StortingetHoring,
): number {
  const aBucket = innspillDeadlineSortBucket(a);
  const bBucket = innspillDeadlineSortBucket(b);
  if (aBucket !== bBucket) return aBucket - bBucket;

  const aTime = innspillDeadlineSortTime(a);
  const bTime = innspillDeadlineSortTime(b);
  if (aTime !== bTime) return aTime - bTime;
  return getHoringTitle(a).localeCompare(getHoringTitle(b), 'nb');
}

/** Nyeste høring først etter starttidspunkt; manglende dato sist; stabil id-tie-break. */
export function compareHoringerByStartDateDesc(a: StortingetHoring, b: StortingetHoring): number {
  const aMs = getHoringStartDate(a)?.getTime() ?? null;
  const bMs = getHoringStartDate(b)?.getTime() ?? null;
  const aHas = aMs !== null;
  const bHas = bMs !== null;
  if (!aHas && !bHas) {
    return String(b.id ?? '').localeCompare(String(a.id ?? ''), 'nb');
  }
  if (!aHas) return 1;
  if (!bHas) return -1;
  if (bMs !== aMs) return bMs - aMs;
  return String(b.id ?? '').localeCompare(String(a.id ?? ''), 'nb');
}

export function formatHoringDeadlineSummary(hearing: StortingetHoring): string {
  const deadline = getHoringInnspillDeadline(hearing);
  if (deadline) {
    const days = getDaysUntilHoringDeadline(hearing);
    const dateLabel = formatDateNb(deadline);
    const relative = formatHoringInnspillFristLabel(hearing);
    if (relative && isHoringOpen(hearing)) {
      return `${relative} (${dateLabel})`;
    }
    if (days != null && days < 0) {
      return `Fristen har gått ut (${dateLabel})`;
    }
    return `Frist ${dateLabel}`;
  }

  const start = getHoringStartDate(hearing);
  if (hearing.horing_status === 'Planlagt' && start) {
    return `Planlagt ${formatDateNb(start)} — frist ikke publisert`;
  }
  if (start && hearing.horing_status !== 'Avholdt') {
    return `Høring ${formatDateNb(start)}`;
  }
  if (hearing.horing_status === 'Planlagt') {
    return 'Frist ikke publisert ennå';
  }
  return 'Ingen frist oppgitt';
}

export function normalizeStortingetUrl(url: string | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('http://')) return `https://${url.slice('http://'.length)}`;
  return url;
}

/** Human-readable host for a link label, so we never say "På stortinget.no" for another site. */
export function getLinkHostLabel(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

/**
 * Stortinget sometimes points `sak_publikasjon` at innstillinger that are not
 * published yet (404). Verify with a cheap HEAD request (cached 1h) before we
 * render the link; callers must fall back to the case page link.
 */
export async function isPublicationLinkReachable(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4_000),
    });
    if (res.ok) return true;
    if (res.status === 405 || res.status === 501) {
      const fallback = await fetch(url, {
        headers: { Range: 'bytes=0-0' },
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(4_000),
      });
      return fallback.ok || fallback.status === 206;
    }
    return false;
  } catch {
    // Network trouble: keep the link rather than hide it on a flaky connection.
    return true;
  }
}

/** Human-readable Stortinget case page (always published, unlike publication links). */
export function getStortingetSakUrl(sakId: string | number): string {
  return `https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=${encodeURIComponent(String(sakId))}`;
}

export function getStortingetHoringPageUrl(hearingId: string): string {
  return `https://www.stortinget.no/no/Hva-skjer-pa-Stortinget/Horing/horing/?h=${encodeURIComponent(hearingId)}`;
}

export function findHoringerForSak(hearings: StortingetHoring[], sakId: string): StortingetHoring[] {
  const id = String(sakId);
  return hearings.filter((hearing) =>
    (hearing.horing_sak_info_liste ?? []).some((sak) => String(sak.sak_id ?? '') === id),
  );
}

/** Preserve an already-linked hearing; never substitute another case's hearing. */
export function selectHoringForSak(
  hearings: StortingetHoring[],
  sakId: string,
  linkedHearingId?: string,
  now = new Date(),
): StortingetHoring | null {
  const matches = findHoringerForSak(hearings, sakId);
  if (linkedHearingId) {
    return matches.find((hearing) => String(hearing.id) === linkedHearingId) ?? null;
  }
  return matches.find((hearing) => isHoringOpen(hearing, now)) ?? matches[0] ?? null;
}

/** Official form for written hearing submissions on stortinget.no (`?h=` = hearing id). */
export function getHoringSkriftligInnspillUrl(hearing: StortingetHoring | { id: string | number }): string {
  const id = encodeURIComponent(String(hearing.id));
  return `https://www.stortinget.no/no/Hva-skjer-pa-Stortinget/Horing/skriv-skriftlig-innspill/?h=${id}`;
}

/** Stortinget list exports can repeat the same hearing (same id + title). */
export function dedupeHoringerByIdAndTitle(hearings: StortingetHoring[]): StortingetHoring[] {
  const seen = new Set<string>();
  const result: StortingetHoring[] = [];
  for (const hearing of hearings) {
    const key = `${String(hearing.id)}:${getHoringTitle(hearing).trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(hearing);
  }
  return result;
}

export function sortHoringer(hearings: StortingetHoring[]): StortingetHoring[] {
  return [...hearings].sort((a, b) => {
    const kindOrder: Record<HoringStatusKind, number> = {
      open: 0,
      planned: 1,
      held: 2,
      cancelled: 3,
    };
    const aKind = getHoringStatusKind(a);
    const bKind = getHoringStatusKind(b);
    if (kindOrder[aKind] !== kindOrder[bKind]) {
      return kindOrder[aKind] - kindOrder[bKind];
    }

    if (aKind === 'open' && bKind === 'open') {
      return compareHoringerByInnspillDeadline(a, b);
    }

    const aDeadline = getHoringInnspillDeadline(a)?.getTime() ?? getHoringStartDate(a)?.getTime() ?? 0;
    const bDeadline = getHoringInnspillDeadline(b)?.getTime() ?? getHoringStartDate(b)?.getTime() ?? 0;
    return bDeadline - aDeadline;
  });
}

export function summarizeHoringer(hearings: StortingetHoring[]) {
  let open = 0;
  let planned = 0;
  let held = 0;
  for (const hearing of hearings) {
    const kind = getHoringStatusKind(hearing);
    if (kind === 'open') open += 1;
    else if (kind === 'planned') planned += 1;
    else held += 1;
  }
  return { open, planned, held, total: hearings.length };
}
