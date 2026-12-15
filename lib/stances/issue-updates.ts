import type { SakVotering } from '@/lib/alignment/types';
import { routes } from '@/lib/routes';
import { SAK_OVERSIKT_INNSTILLING_ANCHOR_ID } from '@/lib/sak/anchors';
import {
  parseSaksgangEventDate,
  SAKSGANG_EVENT_LABELS,
} from '@/lib/sak/saksgang-steps';
import type { StortingetSakDetail } from '@/lib/stortinget';
import {
  getHoringSkriftligInnspillUrl,
  getHoringTitle,
  getStortingetSakUrl,
  parseStortingetDate,
  type StortingetHoring,
} from '@/lib/stortinget-horinger';
import { isProtocolVotering, sakVoteringTimeMs } from '@/lib/stortinget-voteringer';

export type StanceIssueUpdateKind = 'horing' | 'innstilling' | 'votering';

export type StanceIssueUpdateLink = {
  href: string;
  external: boolean;
  label: string;
};

export type StanceIssueUpdateEvent = {
  kind: StanceIssueUpdateKind;
  occurredAt: string;
  title: string;
  detail: string | null;
  link: StanceIssueUpdateLink;
};

const HEARING_SAKSGANG_IDS = new Set(['HOER', 'HOERFRIST']);
const INNSTILLING_SAKSGANG_IDS = new Set(['INNST', 'AVGITT']);
const VEDTAK_SAKSGANG_IDS = new Set(['VEDTAK', 'BEHS', 'LOV']);

function appSakHref(issueId: string, hash?: string): StanceIssueUpdateLink {
  const base = routes.sak(issueId);
  const href = hash ? `${base}#${hash}` : base;
  return { href, external: false, label: 'Åpne saken' };
}

function stortingetSakLink(issueId: string): StanceIssueUpdateLink {
  return {
    href: getStortingetSakUrl(issueId),
    external: true,
    label: 'Se på stortinget.no',
  };
}

function hearingLink(hearing: StortingetHoring, issueId: string): StanceIssueUpdateLink {
  const id = String(hearing.id ?? '').trim();
  if (id && /^\d+$/.test(id)) {
    return {
      href: routes.horing(id),
      external: false,
      label: 'Åpne høringen',
    };
  }
  const url = getHoringSkriftligInnspillUrl(hearing);
  if (url) {
    return { href: url, external: true, label: 'Se på stortinget.no' };
  }
  return appSakHref(issueId);
}

function formatVoteringDetail(votering: SakVotering): string {
  const tema = votering.votering_tema?.trim() || 'Votering';
  const outcome =
    typeof votering.vedtatt === 'boolean'
      ? votering.vedtatt
        ? 'vedtatt'
        : 'ikke vedtatt'
      : 'resultat ukjent';
  const forCount = votering.antall_for ?? 0;
  const motCount = votering.antall_mot ?? 0;
  const absent = votering.antall_ikke_tilstede ?? 0;
  const tally = `${forCount} for, ${motCount} mot${absent > 0 ? `, ${absent} ikke til stede` : ''}`;
  return `${tema}: ${outcome} (${tally})`;
}

function eventDedupeKey(event: StanceIssueUpdateEvent): string {
  return `${event.kind}:${event.occurredAt}:${event.title}`;
}

function pushIfAfter(
  target: StanceIssueUpdateEvent[],
  seen: Set<string>,
  stanceMs: number,
  event: Omit<StanceIssueUpdateEvent, 'occurredAt'> & { occurredAtMs: number },
): void {
  if (event.occurredAtMs <= stanceMs) return;
  const row: StanceIssueUpdateEvent = {
    kind: event.kind,
    occurredAt: new Date(event.occurredAtMs).toISOString(),
    title: event.title,
    detail: event.detail,
    link: event.link,
  };
  const key = eventDedupeKey(row);
  if (seen.has(key)) return;
  seen.add(key);
  target.push(row);
}

function saksgangLabel(event: { id?: string; hendelse_tekst?: string }): string | null {
  const ownText = event.hendelse_tekst?.trim();
  if (ownText) return ownText;
  const id = event.id ?? '';
  return SAKSGANG_EVENT_LABELS[id] ?? null;
}

function collectSaksgangEvents(
  issueId: string,
  detail: StortingetSakDetail | null | undefined,
  stanceMs: number,
  target: StanceIssueUpdateEvent[],
  seen: Set<string>,
): void {
  const steps = detail?.saksgang?.saksgang_steg_liste ?? [];
  for (const step of steps) {
    for (const raw of step.saksgang_hendelse_liste ?? []) {
      const id = raw.id ?? '';
      const date = parseSaksgangEventDate(raw.dato);
      if (!date) continue;
      const label = saksgangLabel(raw);
      if (!label) continue;

      let kind: StanceIssueUpdateKind | null = null;
      if (HEARING_SAKSGANG_IDS.has(id) || /høring/i.test(label)) {
        kind = 'horing';
      } else if (INNSTILLING_SAKSGANG_IDS.has(id)) {
        kind = 'innstilling';
      } else if (VEDTAK_SAKSGANG_IDS.has(id)) {
        kind = 'innstilling';
      } else if (id === 'VOT') {
        kind = 'votering';
      }
      if (!kind) continue;

      const link =
        kind === 'innstilling'
          ? appSakHref(issueId, SAK_OVERSIKT_INNSTILLING_ANCHOR_ID)
          : kind === 'votering'
            ? appSakHref(issueId)
            : stortingetSakLink(issueId);

      pushIfAfter(target, seen, stanceMs, {
        kind,
        occurredAtMs: date.getTime(),
        title: label,
        detail: kind === 'innstilling' && detail?.kortvedtak?.trim() ? detail.kortvedtak.trim() : null,
        link,
      });
    }
  }
}

function collectHearingRows(
  issueId: string,
  hearings: StortingetHoring[],
  stanceMs: number,
  target: StanceIssueUpdateEvent[],
  seen: Set<string>,
): void {
  for (const hearing of hearings) {
    const titleBase = getHoringTitle(hearing);
    const link = hearingLink(hearing, issueId);

    const start = parseStortingetDate(hearing.start_dato);
    if (start) {
      pushIfAfter(target, seen, stanceMs, {
        kind: 'horing',
        occurredAtMs: start.getTime(),
        title: `Høring: ${titleBase}`,
        detail: hearing.komite?.navn?.trim() ? `Komité: ${hearing.komite.navn.trim()}` : null,
        link,
      });
    }

    const deadline = parseStortingetDate(hearing.innspillsfrist);
    if (deadline) {
      pushIfAfter(target, seen, stanceMs, {
        kind: 'horing',
        occurredAtMs: deadline.getTime(),
        title: `Innspillsfrist: ${titleBase}`,
        detail: null,
        link,
      });
    }
  }
}

function collectVoteringer(
  issueId: string,
  voteringer: SakVotering[],
  stanceMs: number,
  target: StanceIssueUpdateEvent[],
  seen: Set<string>,
): void {
  for (const votering of voteringer) {
    if (isProtocolVotering(votering)) continue;
    const ms = sakVoteringTimeMs(votering);
    if (ms == null) continue;
    pushIfAfter(target, seen, stanceMs, {
      kind: 'votering',
      occurredAtMs: ms,
      title: 'Votering i Stortinget',
      detail: formatVoteringDetail(votering),
      link: appSakHref(issueId),
    });
  }
}

export type BuildStanceIssueUpdatesInput = {
  issueId: string;
  stanceUpdatedAt: string;
  detail?: StortingetSakDetail | null;
  hearings?: StortingetHoring[];
  voteringer?: SakVotering[];
};

/** Hendelser på en sak som skjedde etter brukerens sist lagrede holdning. */
export function buildStanceIssueUpdates(input: BuildStanceIssueUpdatesInput): StanceIssueUpdateEvent[] {
  const stanceMs = new Date(input.stanceUpdatedAt).getTime();
  if (!Number.isFinite(stanceMs)) return [];

  const events: StanceIssueUpdateEvent[] = [];
  const seen = new Set<string>();

  collectHearingRows(input.issueId, input.hearings ?? [], stanceMs, events, seen);
  collectSaksgangEvents(input.issueId, input.detail, stanceMs, events, seen);
  collectVoteringer(input.issueId, input.voteringer ?? [], stanceMs, events, seen);

  events.sort((a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime());
  return events;
}

export type StanceIssueUpdatesByIssueId = Record<string, StanceIssueUpdateEvent[]>;