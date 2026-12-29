import { containsRelativeTimeWords } from '@/lib/admin/ord-vs-handling/text-guard';
import {
  composeSomePostText,
  effectiveSomeTextLength,
  SOME_CHANNEL_CHAR_LIMITS,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import { channelFromGenerationFingerprint } from '@/lib/admin/publishing-studio/some-motor/case-key';
import { runSomeMotorEditorialGuard } from '@/lib/admin/publishing-studio/some-motor/editorial-guard';
import { isPublishingReadySomeBody } from '@/lib/admin/publishing-studio/some-motor/text-complete';

const INTERNAL_META_RE = [
  /^innsikt fra trafikk/i,
  /^innsikt fra søk/i,
  /\bredeksjonsmerknad\b/i,
  /\bper \d{1,2}\.\s*(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\s+\d{4}\s+har ikke komiteen\b/i,
  /\bforeligger (?:derfor )?ingen komitevurdering\b/i,
  /\binnstillingen foreligger ikke\b/i,
  /\bvurdering (?:foreligger|er) (?:derfor )?(?:ikke|ukjent)\b/i,
] as const;

const DANGLING_END_RE =
  /\b(kl\.?|ca\.?|for\.?|angående endringer i|operativ evne for)\s*$/i;

const DASHBOARD_ONLY_LINK_RE = /\/dashboard\/sak\//i;

export type SomeThreadPart = {
  partIndex: number;
  bodyText: string;
};

export type SomeQualityGateContext = {
  channel: PublishingSomeChannel;
  bodyText: string;
  linkUrl?: string | null;
  hashtags?: string[];
  threadParts?: SomeThreadPart[];
  sourceCorpus?: string;
  generationFingerprint?: string | null;
  caseKey?: string | null;
  internalFactReceipt?: Record<string, unknown>;
  /** Andre aktive case_key (blogg+sak) i studio eller allerede publisert. */
  duplicateCaseKeys?: ReadonlySet<string>;
  /** case_key som allerede er publisert på denne kanalen. */
  publishedCaseKeysOnChannel?: ReadonlySet<string>;
  /** Lenkesjekk: false når målsiden ikke viser artikkelen. */
  linkReachable?: boolean | null;
  politicianSurnameSet?: ReadonlySet<string>;
};

export type SomeQualityGateResult = {
  ok: boolean;
  reasons: string[];
  checkedAt: string;
};

function pushReason(reasons: string[], reason: string): void {
  if (!reasons.includes(reason)) reasons.push(reason);
}

function receiptIndicatesDecided(receipt: Record<string, unknown>): boolean {
  const milestone = typeof receipt.sakMilestone === 'string' ? receipt.sakMilestone : '';
  if (/^decided:|^vote:/i.test(milestone)) return true;
  const verified = receipt.verifiedFacts;
  if (!Array.isArray(verified)) return false;
  return verified.some(
    (v) =>
      typeof v === 'string' &&
      /\b(vedtak|vedtok|ikke vedtas|nedstemt|avgjort|behandlet)\b/i.test(v),
  );
}

function bodyUsesPresentProposal(text: string): boolean {
  return /\bforeslår\b/i.test(text) && !/\btilrår at forslaget ikke vedtas\b/i.test(text);
}

export function runSomeQualityGates(input: SomeQualityGateContext): SomeQualityGateResult {
  const reasons: string[] = [];
  const checkedAt = new Date().toISOString();
  const text = input.bodyText.replace(/\s+/g, ' ').trim();

  if (!text) {
    return { ok: false, reasons: ['Tom tekst.'], checkedAt };
  }

  if (!isPublishingReadySomeBody(text)) {
    pushReason(reasons, 'Teksten ser ufullstendig eller avkortet ut (mangler helt setning).');
  }
  if (DANGLING_END_RE.test(text) || /…\s*$/.test(text)) {
    pushReason(reasons, 'Teksten slutter midt i en setning eller med utropstegn (…).');
  }

  for (const pattern of INTERNAL_META_RE) {
    if (pattern.test(text)) {
      pushReason(reasons, 'Teksten inneholder intern status- eller redaksjonell metatekst.');
      break;
    }
  }

  if (containsRelativeTimeWords(text)) {
    pushReason(reasons, 'Teksten bruker relative tidsuttrykk — bruk eksakte datoer fra kilden.');
  }

  const fpChannel = channelFromGenerationFingerprint(input.generationFingerprint ?? null);
  if (fpChannel && fpChannel !== input.channel) {
    pushReason(
      reasons,
      `Kanalen (${input.channel}) stemmer ikke med generasjonsnøkkelen (:${fpChannel}).`,
    );
  }

  const link = input.linkUrl?.trim() ?? '';
  if (link && DASHBOARD_ONLY_LINK_RE.test(link)) {
    pushReason(reasons, 'Lenken peker til /dashboard/sak/ — bruk offentlig blogg- eller sakslenke.');
  }

  if (input.linkReachable === false) {
    pushReason(reasons, 'Lenken virker ikke eller viser ikke artikkelen (f.eks. «Artikkel ikke funnet»).');
  }

  const composed = composeSomePostText({
    body: text,
    linkUrl: input.linkUrl ?? null,
    hashtags: input.hashtags,
  });
  const limit = SOME_CHANNEL_CHAR_LIMITS[input.channel];
  if (effectiveSomeTextLength(input.channel, composed) > limit) {
    pushReason(reasons, `Teksten er for lang for ${input.channel} (${limit} tegn inkl. lenke).`);
  }

  if (input.sourceCorpus?.trim()) {
    const guard = runSomeMotorEditorialGuard({
      postText: composed,
      sourceCorpus: input.sourceCorpus,
      politicianSurnameSet: input.politicianSurnameSet,
    });
    if (!guard.ok) {
      for (const r of guard.reasons) pushReason(reasons, r);
    }
  }

  const receipt = input.internalFactReceipt ?? {};
  if (receiptIndicatesDecided(receipt) && bodyUsesPresentProposal(text)) {
    pushReason(reasons, 'Saken er avgjort — innlegget må oppgi utfallet, ikke «foreslår» i presens.');
  }

  const caseKey = input.caseKey?.trim();
  if (caseKey && input.duplicateCaseKeys?.has(caseKey)) {
    pushReason(reasons, 'Samme sak finnes allerede som annet utkast (blogg/Stortinget-duplikat).');
  }
  if (caseKey && input.publishedCaseKeysOnChannel?.has(caseKey)) {
    pushReason(reasons, 'Saken er allerede publisert på denne kanalen.');
  }

  const parts = input.threadParts ?? [];
  for (const part of parts) {
    const partText = part.bodyText.replace(/\s+/g, ' ').trim();
    if (!partText || !isPublishingReadySomeBody(partText)) {
      pushReason(reasons, `Tråddel ${part.partIndex + 1} er ufullstendig.`);
      continue;
    }
    const partComposed = composeSomePostText({
      body: partText,
      linkUrl: part.partIndex === parts.length - 1 ? input.linkUrl ?? null : null,
      hashtags: part.partIndex === parts.length - 1 ? input.hashtags : [],
    });
    if (effectiveSomeTextLength(input.channel, partComposed) > limit) {
      pushReason(reasons, `Tråddel ${part.partIndex + 1} er for lang for ${input.channel}.`);
    }
  }

  return { ok: reasons.length === 0, reasons, checkedAt };
}