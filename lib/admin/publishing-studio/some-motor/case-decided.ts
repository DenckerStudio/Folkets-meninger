import { milestoneFromGenerationFingerprint, parseSakMilestone } from '@/lib/admin/publishing-studio/some-motor/sak-milestone';

/** Endelig utfall — ikke komiteens tilråding før votering. */
const DECIDED_OUTCOME_RE =
  /\b(ikke vedtatt|ble ikke vedtatt|vedtok|vedtak|avgjort|innstillingen ble vedtatt|ferdigbehandlet)\b/i;

/** Stortingsvedtak eller tydelig votering — påkrevd i tråd når saken er avgjort. */
const VOTE_OUTCOME_RE =
  /\b(ikke vedtatt|ble ikke vedtatt|vedtok|vedtatt med \d+ stemmer|ble vedtatt|stemte for|stemte mot|avslått|innstillingen ble vedtatt|ferdigbehandlet|voteringen)\b/i;

const PROPOSAL_FRAMING_RE = /\b(foreslår|har fremmet|fremmet forslag|legger fram|la fram forslag)\b/i;

const COMMITTEE_RECOMMENDS_NO_RE = /\btilrår at forslaget ikke vedtas\b/i;

const NB_MONTHS =
  'januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember';
const NB_DATE_RE = new RegExp(
  `\\b(\\d{1,2})\\.\\s*(${NB_MONTHS})\\s+(\\d{4})\\b`,
  'gi',
);

function parseNorwegianDate(day: string, monthName: string, year: string): Date | null {
  const months: Record<string, number> = {
    januar: 0,
    februar: 1,
    mars: 2,
    april: 3,
    mai: 4,
    juni: 5,
    juli: 6,
    august: 7,
    september: 8,
    oktober: 9,
    november: 10,
    desember: 11,
  };
  const m = months[monthName.toLowerCase()];
  if (m === undefined) return null;
  return new Date(Date.UTC(Number(year), m, Number(day), 12, 0, 0));
}

function corpusHasFutureScheduledVote(corpus: string, now: Date): boolean {
  let latestFuture: Date | null = null;
  for (const match of corpus.matchAll(NB_DATE_RE)) {
    const d = parseNorwegianDate(match[1] ?? '', match[2] ?? '', match[3] ?? '');
    if (!d || d.getTime() <= now.getTime()) continue;
    const window = corpus
      .slice(Math.max(0, (match.index ?? 0) - 80), (match.index ?? 0) + match[0].length + 80)
      .toLowerCase();
    if (!/\b(behandling|votering|planlagt|storting)\b/.test(window)) continue;
    if (!latestFuture || d.getTime() > latestFuture.getTime()) latestFuture = d;
  }
  return latestFuture != null;
}

export function sourceCorpusIndicatesDecidedCase(
  sourceCorpus: string | undefined,
  now = new Date(),
): boolean {
  const corpus = sourceCorpus?.trim() ?? '';
  if (!corpus) return false;

  if (/\bikke ferdigbehandlet\b/i.test(corpus)) return false;
  if (COMMITTEE_RECOMMENDS_NO_RE.test(corpus) && !/\bvedtatt med \d+ stemmer\b/i.test(corpus)) {
    return false;
  }
  if (corpusHasFutureScheduledVote(corpus, now)) {
    return false;
  }

  const decidedCue =
    /\b(vedtatt med \d+ stemmer|votering|ble vedtatt|stemmer for|vedtok|ikke vedtatt|ble ikke vedtatt)\b/i.test(
      corpus,
    );
  if (!decidedCue) return false;

  let latestDecision: Date | null = null;
  for (const match of corpus.matchAll(NB_DATE_RE)) {
    const d = parseNorwegianDate(match[1] ?? '', match[2] ?? '', match[3] ?? '');
    if (!d) continue;
    const window = corpus
      .slice(Math.max(0, (match.index ?? 0) - 80), (match.index ?? 0) + match[0].length + 80)
      .toLowerCase();
    if (!/\b(vedtak|vedtatt|votering|stemte|stemmer|ble vedtatt)\b/.test(window)) continue;
    if (!latestDecision || d.getTime() > latestDecision.getTime()) latestDecision = d;
  }

  if (latestDecision && latestDecision.getTime() < now.getTime()) return true;

  if (/\b(vedtatt med \d+ stemmer|ble vedtatt)\b/i.test(corpus)) return true;
  return false;
}

export function fingerprintIndicatesPastVote(
  generationFingerprint: string | null | undefined,
  now = new Date(),
): boolean {
  const milestone = milestoneFromGenerationFingerprint(generationFingerprint);
  if (!milestone) return false;
  const parsed = parseSakMilestone(milestone);
  if (!parsed || parsed.kind !== 'vote' || !parsed.date) return false;
  const voteDay = new Date(`${parsed.date}T12:00:00Z`);
  return voteDay.getTime() < now.getTime();
}

export function threadTextStatesVoteOutcome(text: string): boolean {
  const t = text.replace(/\s+/g, ' ').trim();
  if (!t) return false;
  return VOTE_OUTCOME_RE.test(t);
}

export function decidedCaseThreadMissingVoteOutcome(combinedThreadText: string, decided: boolean): boolean {
  if (!decided) return false;
  return !threadTextStatesVoteOutcome(combinedThreadText);
}

export function postTextUsesPresentProposalAboutDecidedCase(
  text: string,
  decided: boolean,
  options?: { combinedThreadText?: string },
): boolean {
  if (!decided) return false;
  const combined = options?.combinedThreadText?.replace(/\s+/g, ' ').trim() ?? '';
  if (combined && threadTextStatesVoteOutcome(combined)) return false;
  if (!PROPOSAL_FRAMING_RE.test(text)) return false;
  if (threadTextStatesVoteOutcome(text)) return false;
  return true;
}

export function receiptIndicatesDecided(receipt: Record<string, unknown>, now = new Date()): boolean {
  const milestone =
    typeof receipt.sakMilestone === 'string'
      ? receipt.sakMilestone
      : typeof receipt.generationMilestone === 'string'
        ? receipt.generationMilestone
        : '';
  if (milestone && parseSakMilestone(milestone)?.kind === 'vote') {
    const parsed = parseSakMilestone(milestone);
    if (parsed?.date) {
      const voteDay = new Date(`${parsed.date}T12:00:00Z`);
      if (voteDay.getTime() < now.getTime()) return true;
    }
  }

  const verified = receipt.verifiedFacts;
  if (!Array.isArray(verified)) return false;
  return verified.some(
    (v) => typeof v === 'string' && DECIDED_OUTCOME_RE.test(v),
  );
}

export function draftIndicatesDecidedCase(input: {
  generationFingerprint?: string | null;
  internalFactReceipt?: Record<string, unknown>;
  bodyText?: string;
  threadParts?: Array<{ bodyText: string }>;
  sourceCorpus?: string;
  now?: Date;
}): boolean {
  const now = input.now ?? new Date();
  if (fingerprintIndicatesPastVote(input.generationFingerprint, now)) return true;
  if (receiptIndicatesDecided(input.internalFactReceipt ?? {}, now)) return true;
  if (sourceCorpusIndicatesDecidedCase(input.sourceCorpus, now)) return true;
  const combined = [
    input.bodyText ?? '',
    ...(input.threadParts?.map((p) => p.bodyText) ?? []),
    input.sourceCorpus ?? '',
  ]
    .join(' ')
    .trim();
  if (combined && DECIDED_OUTCOME_RE.test(combined)) {
    if (/\b(ble ikke vedtatt|ikke vedtatt|vedtok)\b/i.test(combined)) return true;
  }
  const body = input.bodyText?.trim() ?? '';
  if (body && DECIDED_OUTCOME_RE.test(body) && !/\b(sk|kommer til å|planlagt)\b/i.test(body)) {
    return fingerprintIndicatesPastVote(input.generationFingerprint, now) || /\b\d{4}\b/.test(body);
  }
  return false;
}