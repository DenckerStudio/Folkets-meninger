import { containsRelativeTimeWords } from '@/lib/admin/ord-vs-handling/text-guard';
import {
  composeSomePostText,
  effectiveSomeTextLength,
  SOME_CHANNEL_CHAR_LIMITS,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import { channelFromGenerationFingerprint } from '@/lib/admin/publishing-studio/some-motor/case-key';
import {
  draftIndicatesDecidedCase,
  postTextUsesPresentProposalAboutDecidedCase,
  decidedCaseThreadMissingVoteOutcome,
  rejectStaleDecidedCaseForSomePost,
} from '@/lib/admin/publishing-studio/some-motor/case-decided';
import { textPresentsExpiredDeadline } from '@/lib/admin/publishing-studio/some-motor/expired-deadline-guard';
import { runSomeMotorEditorialGuard } from '@/lib/admin/publishing-studio/some-motor/editorial-guard';
import { textContainsRedaksjonsmerknad } from '@/lib/admin/publishing-studio/some-motor/redaksjonsmerknad';
import { textUsesInexactDeadlineDates } from '@/lib/admin/publishing-studio/some-motor/inexact-date-guard';
import { rejectThinOrUnclearSomePost } from '@/lib/admin/publishing-studio/some-motor/substance-guard';
import {
  threadPartHasRepeatedSentences,
  threadPartLooksLikeTitleOnly,
  threadPartSubstantiallyRepeatsEarlier,
} from '@/lib/admin/publishing-studio/some-motor/thread-part-guard';
import { isPublishingReadySomeBody } from '@/lib/admin/publishing-studio/some-motor/text-complete';
import {
  INTERNAL_PHRASE_RE,
  isSentenceUsableForThread,
} from '@/lib/admin/publishing-studio/some-motor/thread-sentence-filter';
import {
  mirrorBodyTextFromThreadParts,
  normalizeThreadParts,
} from '@/lib/admin/publishing-studio/some-motor/thread-publish-sync';

const INTERNAL_META_RE = [
  /^innsikt fra trafikk/i,
  /^innsikt fra søk/i,
  /\bper \d{1,2}\.\s*(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\s+\d{4}\s+har ikke komiteen\b/i,
  /\bforeligger (?:derfor )?ingen komitevurdering\b/i,
  /\bforeligger ikke komiteens innstilling\b/i,
  /\binnstillingen foreligger ikke\b/i,
  /\bkomiteens vurdering er derfor ikke kjent\b/i,
  /\bvurdering (?:foreligger|er) (?:derfor )?(?:ikke|ukjent)\b/i,
] as const;

const DANGLING_END_RE = /\b(kl\.?|ca\.?|for\.?)\s*$/i;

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
  canonicalCaseKey?: string | null;
  relatedTitle?: string | null;
  internalFactReceipt?: Record<string, unknown>;
  duplicateChannelKeys?: ReadonlySet<string>;
  publishedCaseKeysOnChannel?: ReadonlySet<string>;
  /** Må være true når lenken er sjekket og gyldig; false ved feil; null/undefined hvis ikke sjekket ennå. */
  linkReachable?: boolean | null;
  politicianSurnameSet?: ReadonlySet<string>;
  skipSubstanceCheck?: boolean;
};

export type SomeQualityGateResult = {
  ok: boolean;
  reasons: string[];
  checkedAt: string;
};

function pushReason(reasons: string[], reason: string): void {
  if (!reasons.includes(reason)) reasons.push(reason);
}

function scanTextForMeta(text: string, reasons: string[]): void {
  if (textContainsRedaksjonsmerknad(text)) {
    pushReason(reasons, 'Teksten inneholder redaksjonell slette-merknad (REDAKSJONSMERKNAD).');
  }
  if (INTERNAL_PHRASE_RE.test(text)) {
    pushReason(reasons, 'Teksten inneholder intern status- eller redaksjonell metatekst.');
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
  const inexact = textUsesInexactDeadlineDates(text);
  if (inexact) pushReason(reasons, inexact);
  const expiredDeadline = textPresentsExpiredDeadline(text);
  if (expiredDeadline) pushReason(reasons, expiredDeadline);
}

function groundTextAgainstSource(
  partText: string,
  sourceCorpus: string,
  politicianSurnameSet: ReadonlySet<string> | undefined,
  label: string,
  reasons: string[],
): void {
  if (!sourceCorpus.trim()) return;
  const guard = runSomeMotorEditorialGuard({
    postText: partText,
    sourceCorpus,
    politicianSurnameSet,
  });
  if (!guard.ok) {
    for (const r of guard.reasons) pushReason(reasons, `${label}: ${r}`);
  }
}

function checkBodyLength(
  channel: PublishingSomeChannel,
  body: string,
  linkUrl: string | null | undefined,
  hashtags: string[] | undefined,
  reasons: string[],
  label: string,
): void {
  const composed = composeSomePostText({ body, linkUrl, hashtags });
  const limit = SOME_CHANNEL_CHAR_LIMITS[channel];
  if (effectiveSomeTextLength(channel, composed) > limit) {
    pushReason(reasons, `${label} er for lang for ${channel} (${limit} tegn inkl. lenke).`);
  }
}

export function runSomeQualityGates(input: SomeQualityGateContext): SomeQualityGateResult {
  const reasons: string[] = [];
  const checkedAt = new Date().toISOString();
  const parts = normalizeThreadParts(input.threadParts ?? []);
  const text =
    mirrorBodyTextFromThreadParts(parts) || input.bodyText.replace(/\s+/g, ' ').trim();
  const canonical = input.canonicalCaseKey?.trim() || input.caseKey?.trim() || '';

  if (parts.length < 2) {
    pushReason(reasons, 'Tråden må ha minst to deler med ny informasjon fra kilden.');
    return { ok: false, reasons, checkedAt };
  }

  if (!text) {
    return { ok: false, reasons: ['Tom tekst.'], checkedAt };
  }

  const fpChannel = channelFromGenerationFingerprint(input.generationFingerprint ?? null);
  if (fpChannel && fpChannel !== input.channel) {
    pushReason(
      reasons,
      `Kanalen (${input.channel}) stemmer ikke med generasjonsnøkkelen (:${fpChannel}).`,
    );
  }

  const link = input.linkUrl?.trim() ?? '';
  if (link) {
    if (input.linkReachable !== true) {
      pushReason(
        reasons,
        input.linkReachable === false
          ? 'Lenken virker ikke eller viser ikke artikkelen (f.eks. «Artikkel ikke funnet»).'
          : 'Lenken er ikke verifisert — kjør kvalitetssjekk på nytt.',
      );
    }
  }

  const channelDup = canonical ? `${canonical}|${input.channel}` : '';
  if (channelDup && input.duplicateChannelKeys?.has(channelDup)) {
    pushReason(reasons, 'Det finnes mer enn ett utkast for samme sak på samme kanal.');
  }
  const publishedKey = canonical ? `${input.channel}:${canonical}` : '';
  if (publishedKey && input.publishedCaseKeysOnChannel?.has(publishedKey)) {
    pushReason(reasons, 'Saken er allerede publisert eller planlagt på denne kanalen.');
  }

  const decided = draftIndicatesDecidedCase({
    generationFingerprint: input.generationFingerprint,
    internalFactReceipt: input.internalFactReceipt,
    bodyText: text,
    threadParts: parts,
    sourceCorpus: input.sourceCorpus,
  });

  const staleDecided = rejectStaleDecidedCaseForSomePost({
    generationFingerprint: input.generationFingerprint,
    internalFactReceipt: input.internalFactReceipt,
    bodyText: text,
    threadParts: parts,
    sourceCorpus: input.sourceCorpus,
  });
  if (staleDecided) pushReason(reasons, staleDecided);

  const combinedThread = parts
    .map((p) => p.bodyText.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(' ');

  if (!input.skipSubstanceCheck) {
    const thin = rejectThinOrUnclearSomePost(combinedThread, input.relatedTitle);
    if (thin) pushReason(reasons, thin);
    if (decidedCaseThreadMissingVoteOutcome(combinedThread, decided)) {
      pushReason(reasons, 'Avgjort sak må oppgi votering eller utfall i tråden.');
    }
  }

  const earlierPartTexts: string[] = [];
  for (const part of parts) {
    const partText = part.bodyText.replace(/\s+/g, ' ').trim();
    const label = `Tråddel ${part.partIndex + 1}`;
    if (!partText || !isPublishingReadySomeBody(partText)) {
      pushReason(reasons, `${label} er ufullstendig.`);
      continue;
    }
    if (!isSentenceUsableForThread(partText)) {
      pushReason(reasons, `${label} inneholder ugyldig eller intern tekst.`);
    }
    scanTextForMeta(partText, reasons);
    if (DANGLING_END_RE.test(partText) || /…\s*$/.test(partText) || /\bkl\.?\s*$/i.test(partText)) {
      pushReason(reasons, `${label} slutter midt i en setning eller med «kl.».`);
    }
    if (
      postTextUsesPresentProposalAboutDecidedCase(partText, decided, { combinedThreadText: combinedThread })
    ) {
      pushReason(reasons, `${label} framstiller forslag som pågående om en allerede avgjort sak.`);
    }
    checkBodyLength(
      input.channel,
      partText,
      part.partIndex === parts.length - 1 ? input.linkUrl : null,
      part.partIndex === parts.length - 1 ? input.hashtags : [],
      reasons,
      label,
    );
    if (threadPartLooksLikeTitleOnly(partText, input.relatedTitle)) {
      pushReason(reasons, `${label} er bare tittel eller overskrift — må inneholde fakta.`);
    }
    if (input.relatedTitle && partText.toLowerCase().startsWith(input.relatedTitle.trim().toLowerCase())) {
      const rest = partText.slice(input.relatedTitle.length).trim();
      if (rest.length < 40) {
        pushReason(reasons, `${label} starter bare med tittelen — må legge til fakta fra kilden.`);
      }
    }
    if (threadPartHasRepeatedSentences(partText)) {
      pushReason(reasons, `${label} gjentar samme setning inni delen.`);
    }
    if (threadPartSubstantiallyRepeatsEarlier(partText, earlierPartTexts, input.relatedTitle)) {
      pushReason(reasons, `${label} gjentar for mye av en tidligere del uten ny informasjon.`);
    }
    if (input.sourceCorpus?.trim()) {
      groundTextAgainstSource(
        partText,
        input.sourceCorpus,
        input.politicianSurnameSet,
        label,
        reasons,
      );
    }
    earlierPartTexts.push(partText);
  }

  return { ok: reasons.length === 0, reasons, checkedAt };
}