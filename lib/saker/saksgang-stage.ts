import type { StortingetSakDetail } from '@/lib/stortinget';
import type { SakTreatmentStatus } from '@/lib/sak-status';
import { formatSaksgangEventDate, parseSaksgangEventDate } from '@/lib/sak/saksgang-steps';

export const SAKSGANG_COMPACT_STEPS = [
  'forslag',
  'komite',
  'innstilling',
  'votering',
  'vedtak',
] as const;

export type SaksgangCompactStepId = (typeof SAKSGANG_COMPACT_STEPS)[number];

export type SaksgangCompactStepStatus = 'completed' | 'current' | 'upcoming';

export type SaksgangCompactStep = {
  id: SaksgangCompactStepId;
  label: string;
  status: SaksgangCompactStepStatus;
  /** Formater dato fra Stortingets saksgang når vi har den; ellers null. */
  dateLabel: string | null;
};

export type SaksgangCompactTimeline = {
  steps: SaksgangCompactStep[];
  activeStepId: SaksgangCompactStepId | null;
};

export const SAKSGANG_COMPACT_STEP_EXPLANATIONS: Record<SaksgangCompactStepId, string> = {
  forslag:
    'Forslaget kommer inn i Stortinget — som lovforslag fra regjeringen eller som representantforslag. Da får saken nummer og blir synlig på dagsorden.',
  komite:
    'En stortingskomité går gjennom saken, kan innhente dokumenter og høre parter. Komiteen skriver en vurdering til Stortinget.',
  innstilling:
    'Komiteen leverer sin innstilling: en anbefaling til hele Stortinget om hva som bør vedtas. Teksten ligger ofte under «Innstilling» på saken.',
  votering:
    'Stortinget debatterer og stemmer over innstillingen eller forslaget. Resultatet viser om flertallet er for eller mot.',
  vedtak:
    'Når saken er ferdig behandlet, har Stortinget fattet vedtak — for eksempel vedtatt en lov eller avslått et forslag.',
};

const STEP_LABELS: Record<SaksgangCompactStepId, string> = {
  forslag: 'Forslag',
  komite: 'Komité',
  innstilling: 'Innstilling',
  votering: 'Votering',
  vedtak: 'Vedtak',
};

const FORSLAG_EVENT_IDS = new Set(['FRADEP', 'FRAREP', 'SAK', 'FREMMET', 'FREMSATT', 'REFS']);
const KOMITE_EVENT_IDS = new Set(['SENDT', 'KOMITE', 'HOER', 'HOERFRIST', 'ORDFORER']);
const INNSTILLING_EVENT_IDS = new Set(['INNST', 'AVGITT']);
const VOTERING_EVENT_IDS = new Set(['BEHS', 'PLBEHS', 'VOT', 'DEBATT']);
const VEDTAK_EVENT_IDS = new Set(['VEDTAK', 'LOV']);

const EVENT_IDS_BY_STEP: Record<SaksgangCompactStepId, ReadonlySet<string>> = {
  forslag: FORSLAG_EVENT_IDS,
  komite: KOMITE_EVENT_IDS,
  innstilling: INNSTILLING_EVENT_IDS,
  votering: VOTERING_EVENT_IDS,
  vedtak: VEDTAK_EVENT_IDS,
};

type RawStep = NonNullable<StortingetSakDetail['saksgang']>['saksgang_steg_liste'];

function collectPastEvents(
  stegListe: RawStep,
  now: Date,
): Array<{ id: string; dateLabel: string | null }> {
  const out: Array<{ id: string; dateLabel: string | null }> = [];
  for (const steg of stegListe ?? []) {
    for (const h of steg.saksgang_hendelse_liste ?? []) {
      const id = h.id?.trim();
      if (!id) continue;
      const parsed = parseSaksgangEventDate(h.dato);
      if (parsed && parsed.getTime() > now.getTime()) continue;
      const dateLabel = formatSaksgangEventDate(h.dato);
      out.push({ id, dateLabel });
    }
  }
  return out;
}

function latestDateLabelForIds(
  events: Array<{ id: string; dateLabel: string | null }>,
  ids: ReadonlySet<string>,
): string | null {
  let label: string | null = null;
  for (const evt of events) {
    if (!ids.has(evt.id)) continue;
    if (evt.dateLabel) label = evt.dateLabel;
  }
  return label;
}

function hasEvent(events: Array<{ id: string }>, ids: ReadonlySet<string>): boolean {
  return events.some((evt) => ids.has(evt.id));
}

export type DeriveSaksgangCompactTimelineInput = {
  detail: Pick<
    StortingetSakDetail,
    'ferdigbehandlet' | 'innstillingstekst' | 'kortvedtak' | 'vedtakstekst' | 'henvisning' | 'saksgang'
  > | null;
  treatmentStatus: SakTreatmentStatus;
  /** Når stemmekart/voteringer er lastet og det finnes minst én votering for saken. */
  hasVoteringer?: boolean;
  now?: Date;
};

export function deriveSaksgangCompactTimeline(
  input: DeriveSaksgangCompactTimelineInput,
): SaksgangCompactTimeline {
  const now = input.now ?? new Date();
  const detail = input.detail;
  const stegListe = detail?.saksgang?.saksgang_steg_liste;
  const pastEvents = collectPastEvents(stegListe, now);

  const innstillingstekst = detail?.innstillingstekst?.trim();
  const kortvedtak = detail?.kortvedtak?.trim();
  const vedtakstekst = detail?.vedtakstekst?.trim();
  const henvisning = detail?.henvisning?.trim();

  const ferdig =
    detail?.ferdigbehandlet === true ||
    input.treatmentStatus === 'closed' ||
    Boolean(kortvedtak || vedtakstekst);

  const hasForslag =
    hasEvent(pastEvents, FORSLAG_EVENT_IDS) ||
    Boolean(henvisning) ||
    pastEvents.some((e) => e.id === 'SAK');

  const hasInnstilling =
    hasEvent(pastEvents, INNSTILLING_EVENT_IDS) || Boolean(innstillingstekst);

  const hasVotering =
    hasEvent(pastEvents, VOTERING_EVENT_IDS) || input.hasVoteringer === true;

  const hasVedtak =
    ferdig || hasEvent(pastEvents, VEDTAK_EVENT_IDS) || Boolean(kortvedtak || vedtakstekst);

  let activeStepId: SaksgangCompactStepId | null = null;
  if (!hasVedtak) {
    if (!hasForslag) activeStepId = 'forslag';
    else if (!hasInnstilling) activeStepId = 'komite';
    else if (!hasVotering) activeStepId = 'innstilling';
    else activeStepId = 'votering';
  }

  const activeIndex =
    activeStepId != null ? SAKSGANG_COMPACT_STEPS.indexOf(activeStepId) : SAKSGANG_COMPACT_STEPS.length;

  const steps: SaksgangCompactStep[] = SAKSGANG_COMPACT_STEPS.map((id, index) => {
    let status: SaksgangCompactStepStatus;
    if (hasVedtak || index < activeIndex) {
      status = 'completed';
    } else if (index === activeIndex) {
      status = 'current';
    } else {
      status = 'upcoming';
    }
    const dateLabel = latestDateLabelForIds(pastEvents, EVENT_IDS_BY_STEP[id]);
    return {
      id,
      label: STEP_LABELS[id],
      status,
      dateLabel,
    };
  });

  return { steps, activeStepId };
}