import 'server-only';

import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import { POLL_DRAFT_ARGUMENT_FOR_MARKER } from '@/lib/admin/poll-threshold/build-poll-draft-text';
import { STORTINGET_POLL_NEUTRAL_SUMMARY_MAX } from '@/lib/polls/stortinget-poll-admin';

function guardTokens(text: string): Set<string> {
  const tokens = new Set<string>();
  const patterns = [
    /\b\d{4,}\b/g,
    /\b\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}\b/g,
    /\b(?:Prop\.|Innst\.|Dokument)\s*\d+[-/]?\d*\b/gi,
    /\b[A-ZÆØÅ][a-zæøå]+(?:\s+[A-ZÆØÅ][a-zæøå]+)+\b/g,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const token = match[0].trim();
      if (token) tokens.add(token.toLowerCase());
    }
  }
  return tokens;
}

function ingressGuardPreserved(original: string, polishedIngress: string): boolean {
  const before = guardTokens(original);
  const after = guardTokens(polishedIngress);
  for (const token of before) {
    if (!after.has(token)) return false;
  }
  return true;
}

export async function maybePolishPollDraftIngress(build: {
  neutralSummary: string;
  ingressOnly: string;
}): Promise<{
  text: string;
  aiUsed: boolean;
}> {
  const markerIndex = build.neutralSummary.indexOf(POLL_DRAFT_ARGUMENT_FOR_MARKER);
  const argsTail =
    markerIndex >= 0 ? build.neutralSummary.slice(markerIndex) : POLL_DRAFT_ARGUMENT_FOR_MARKER;
  const ingress = build.ingressOnly.trim();
  if (!ingress || markerIndex < 0) {
    return { text: build.neutralSummary, aiUsed: false };
  }
  if (!isAnswerLlmConfigured()) {
    return { text: build.neutralSummary, aiUsed: false };
  }

  const prompt = [
    'Du er redaksjonell språkvask for et avstemningsutkast på norsk bokmål.',
    'Oppgave: omformuler KUN innledningsteksten nedenfor til tydeligere bokmål.',
    'Ikke legg til nye fakta, tall, sitater, navn eller kilder.',
    'Svar med kun innledningsteksten — ikke argumentlistene.',
    '',
    ingress,
  ].join('\n');

  try {
    const rewritten = await generateWithAnswerLlm(prompt, { timeoutMs: 45_000 });
    const polishedIngress = rewritten.trim();
    if (
      !polishedIngress ||
      polishedIngress.length > STORTINGET_POLL_NEUTRAL_SUMMARY_MAX ||
      !ingressGuardPreserved(ingress, polishedIngress)
    ) {
      return { text: build.neutralSummary, aiUsed: false };
    }
    const merged = `${polishedIngress}${argsTail}`;
    if (merged.length > STORTINGET_POLL_NEUTRAL_SUMMARY_MAX) {
      return { text: build.neutralSummary, aiUsed: false };
    }
    return { text: merged, aiUsed: true };
  } catch {
    return { text: build.neutralSummary, aiUsed: false };
  }
}