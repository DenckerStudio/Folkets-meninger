import 'server-only';

import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import { STORTINGET_POLL_NEUTRAL_SUMMARY_MAX } from '@/lib/polls/stortinget-poll-admin';

export async function maybePolishPollDraftIngress(neutralSummary: string): Promise<{
  text: string;
  aiUsed: boolean;
}> {
  if (!isAnswerLlmConfigured()) {
    return { text: neutralSummary, aiUsed: false };
  }

  const prompt = [
    'Du er redaksjonell språkvask for et avstemningsutkast på norsk bokmål.',
    'Oppgave: omformuler kun innledningsteksten (før linjen «Argumenter for:») til tydeligere bokmål.',
    'Behold alle fakta, lister og avsnitt etter «Argumenter for:» uendret.',
    'Ikke legg til nye fakta, tall, sitater eller kilder.',
    'Svar med hele teksten, ikke bare innledningen.',
    '',
    neutralSummary,
  ].join('\n');

  try {
    const rewritten = await generateWithAnswerLlm(prompt, { timeoutMs: 45_000 });
    const trimmed = rewritten.trim();
    if (!trimmed || trimmed.length > STORTINGET_POLL_NEUTRAL_SUMMARY_MAX) {
      return { text: neutralSummary, aiUsed: false };
    }
    return { text: trimmed, aiUsed: true };
  } catch {
    return { text: neutralSummary, aiUsed: false };
  }
}