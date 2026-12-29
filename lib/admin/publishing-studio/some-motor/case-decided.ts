import { milestoneFromGenerationFingerprint, parseSakMilestone } from '@/lib/admin/publishing-studio/some-motor/sak-milestone';

const DECIDED_OUTCOME_RE =
  /\b(ikke vedtatt|ble ikke vedtatt|vedtok|vedtak|avgjort|ferdigbehandlet|tilrår at forslaget ikke vedtas|innstillingen ble vedtatt)\b/i;

const PRESENT_PROPOSAL_RE = /\bforeslår\b/i;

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

export function postTextUsesPresentProposalAboutDecidedCase(text: string, decided: boolean): boolean {
  if (!decided) return false;
  if (!PRESENT_PROPOSAL_RE.test(text)) return false;
  if (DECIDED_OUTCOME_RE.test(text)) return false;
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
  const combined = [
    input.bodyText ?? '',
    ...(input.threadParts?.map((p) => p.bodyText) ?? []),
    input.sourceCorpus ?? '',
  ]
    .join(' ')
    .trim();
  if (combined && DECIDED_OUTCOME_RE.test(combined)) {
    if (/\b(ferdigbehandlet|ble ikke vedtatt|ikke vedtatt|vedtok)\b/i.test(combined)) return true;
  }
  const body = input.bodyText?.trim() ?? '';
  if (body && DECIDED_OUTCOME_RE.test(body) && !/\b(sk|kommer til å|planlagt)\b/i.test(body)) {
    return fingerprintIndicatesPastVote(input.generationFingerprint, now) || /\b\d{4}\b/.test(body);
  }
  return false;
}