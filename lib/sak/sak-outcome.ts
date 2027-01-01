import type { SakTreatmentStatus } from '@/lib/sak-status';
import { getSakTreatmentLabel } from '@/lib/sak-status';

export type SakOutcomeKind = 'adopted' | 'rejected' | 'pending' | 'unknown';

export type SakOutcome = {
  kind: SakOutcomeKind;
  /** «Vedtatt» / «Ikke vedtatt» / «Under behandling»; `null` når utfallet ikke går fram av Stortingets tekst. */
  label: string | null;
  /** Stortingets egen setning som sier utfallet, f.eks. «Forslaget ble ikke vedtatt.» */
  sentence: string | null;
};

// Only explicit, completed outcomes. In particular, a committee recommendation
// (even when later adopted) is not necessarily adoption of the underlying proposal.
const REJECTED_RE =
  /\b(?:ble|vart|er)\s+ikke\s+(?:enstemmig\s+)?(?:vedtatt|bifalt)\b|\b(?:ble|vart|er)\s+(?:avvist|forkastet)\b|\bvedtok\s+ikke\b|\bikke\s+(?:har\s+)?(?:vedtatt|bifalt)\b/gi;
const ADOPTED_RE =
  /\b(?:ble|vart|er)\s+(?:enstemmig\s+)?(?:vedtatt|bifalt)\b|\bStortinget\s+(?:har\s+)?(?:enstemmig\s+)?vedtatt\b|\b(?:Stortinget|men|og)\s+vedtok\b|\bStortinget\s+(?:har\s+)?(?:enstemmig\s+)?samtykket\s+til\b/i;
const NOT_DECISION_RE =
  /\b(?:komiteen|komitéen|komiteens|komitéens|mindretallet|flertallet)\s+(?:tilrår|tilrådde|tilråding|anbefaler|anbefalte|foreslår|foreslo|innstilling|mener|mente|ønsker|ønsket|vedtok)\b|\bi\s+komit[eé]en\b|\b(?:forslag om|foreslår at|foreslått at|anbefaler at|tilrår at|dersom|hvis|om det blir|kan bli|vil bli|skal bli|bør bli)\b/i;
const AMBIGUOUS_RE =
  /\b(?:innstilling(?:en|ens|a)?|tilråding(?:en|ens|a)?)\s+(?:ble|vart|er)\s+(?:ikke\s+)?(?:vedtatt|bifalt|forkastet|avvist)\b|\b(?:delvis|deler av|med endringer|med unntak av|unntatt|ikke bare|ikke forkastet|ikke avvist)\b|\b(?:men|mens|derimot)\b[^.!?]*\b(?:ikke|forkastet|avvist|vedtatt|bifalt|vedtok)\b/i;

function splitSentences(text: string): string[] {
  return text
    .split(/\r?\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

type Evidence = { adopted: boolean; rejected: boolean; ambiguous: boolean };

function classifySentence(sentence: string): Evidence {
  const rejected = [...sentence.matchAll(REJECTED_RE)].length > 0;
  // Mask actual negative expressions, not the rest of the sentence; this preserves
  // a second explicit adoption in the same sentence.
  const adopted = ADOPTED_RE.test(sentence.replace(REJECTED_RE, ' '));
  if (NOT_DECISION_RE.test(sentence)) {
    // An explicitly hypothetical/recommended outcome isn't evidence of a decision.
    return { adopted: false, rejected: false, ambiguous: adopted || rejected };
  }
  const ambiguous = AMBIGUOUS_RE.test(sentence) && (adopted || rejected);
  return { adopted, rejected, ambiguous };
}

/**
 * Utfall av en sak, utledet kun av det Stortinget selv skriver.
 * Begge tekstkilder vurderes: blandede eller motstridende utfall og tvetydig
 * belegg gir `unknown` – vi gjetter ikke. Første eksplisitte setning fra
 * kortvedtak foretrekkes som sitat når kildene ikke motsier hverandre.
 */
export function deriveSakOutcome(input: {
  status: SakTreatmentStatus;
  kortvedtak?: string | null;
  vedtakstekst?: string | null;
}): SakOutcome {
  if (input.status === 'pending') {
    return { kind: 'pending', label: getSakTreatmentLabel('pending'), sentence: null };
  }

  let rejected: string | null = null;
  let adopted: string | null = null;
  let ambiguous = false;
  for (const source of [input.kortvedtak, input.vedtakstekst]) {
    const text = source?.trim();
    if (!text) continue;
    for (const sentence of splitSentences(text)) {
      const evidence = classifySentence(sentence);
      if (evidence.rejected) rejected ??= sentence;
      if (evidence.adopted) adopted ??= sentence;
      ambiguous ||= evidence.ambiguous;
    }
  }

  if (!ambiguous && rejected && !adopted) {
    return { kind: 'rejected', label: 'Ikke vedtatt', sentence: rejected };
  }
  if (!ambiguous && adopted && !rejected) {
    return { kind: 'adopted', label: 'Vedtatt', sentence: adopted };
  }
  return { kind: 'unknown', label: null, sentence: null };
}

/** Kort status til lister: utfall når det er kjent, ellers behandlingsstatus. */
export function sakStatusOrOutcomeLabel(input: {
  status: SakTreatmentStatus;
  kortvedtak?: string | null;
  vedtakstekst?: string | null;
}): string {
  return deriveSakOutcome(input).label ?? getSakTreatmentLabel(input.status);
}
