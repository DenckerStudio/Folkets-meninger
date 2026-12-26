import 'server-only';

import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import type { AboutSuggestion, AboutWrittenPiece } from '@/lib/blog/about-suggestions';
import type { AboutEditorialSignals } from '@/lib/blog/about-suggestions-editorial.types';
import {
  buildDeterministicEditorialAboutSuggestions,
  buildEditorialContextDocument,
} from '@/lib/blog/about-suggestions-editorial.shared';
import {
  politicianTrafficSectionTitle,
  resolvePoliticianTrafficLabelMode,
} from '@/lib/blog/about-suggestions-traffic.shared';
import { createAboutSuggestion } from '@/lib/blog/about-suggestions';
import { sanitizeAboutSuggestionKey } from '@/lib/blog/about-suggestion-key-sanitize';

const AI_TIMEOUT_MS = 12_000;

type AiSuggestionPayload = {
  key?: string;
  title?: string;
  angle?: string;
  reason?: string;
};

export async function synthesizeEditorialAboutSuggestionsWithLlm(
  signals: AboutEditorialSignals,
  written: AboutWrittenPiece[],
): Promise<AboutSuggestion[] | null> {
  if (!isAnswerLlmConfigured()) return null;
  const context = buildEditorialContextDocument(signals);
  const labelMode = resolvePoliticianTrafficLabelMode({
    searchLogDataAvailable: signals.searchLogDataAvailable,
    leadingFromSearchLogs:
      signals.searchLogDataAvailable &&
      signals.topSearchQueries7.length > 0 &&
      signals.topPoliticians7.length === 0,
  });
  const politicianTitle = politicianTrafficSectionTitle(labelMode);

  const prompt = `Du er redaktør for «Om Folkets Meninger» (norsk bokmål).
Gi KUN JSON på formen {"suggestions":[{"key":"trafikk:...","title":"...","angle":"...","reason":"..."}]} med nøyaktig tre forslag.

Vinkler (bruk disse titlene som utgangspunkt, juster bare om nødvendig for klarhet):
1. "${politicianTitle}"
2. "Saken flest leser nå – og hva folk mener"
3. "Fra NRK Debatten til Stortinget"

STRENGE regler:
- Bruk kun eksakte datoer (YYYY-MM-DD) fra dokumentet under — ingen ord som «i går», «nylig», «denne uken».
- Ikke finn opp årsaker; hvis ingen årsak er dokumentert, skriv at ingen enkelt årsak er bekreftet i dokumentene.
- Ikke skriv brukernavn, e-post eller IP.
- angle og reason: én setning hver, maks 280 tegn.

Dokumenterte fakta:
${context}`;

  try {
    const raw = await generateWithAnswerLlm(prompt, { timeoutMs: AI_TIMEOUT_MS });
    const parsed = JSON.parse(raw) as { suggestions?: AiSuggestionPayload[] };
    if (!Array.isArray(parsed.suggestions)) return null;
    const items: AboutSuggestion[] = [];
    for (const [index, row] of parsed.suggestions.slice(0, 3).entries()) {
      const rawKey = typeof row.key === 'string' ? row.key : '';
      const key = rawKey.trim()
        ? sanitizeAboutSuggestionKey(rawKey, { fallbackIndex: index })
        : '';
      const title = typeof row.title === 'string' ? row.title.trim() : '';
      const angle = typeof row.angle === 'string' ? row.angle.trim() : '';
      const reason = typeof row.reason === 'string' ? row.reason.trim() : '';
      if (!key || !title || !angle || !reason) continue;
      const suggestion = createAboutSuggestion({
        key,
        title,
        angle,
        reason,
        source: 'trafikk',
        written,
      });
      if (suggestion) items.push(suggestion);
    }
    return items.length > 0 ? items : null;
  } catch {
    return null;
  }
}

export async function buildEditorialAboutSuggestions(
  signals: AboutEditorialSignals,
  written: AboutWrittenPiece[],
): Promise<AboutSuggestion[]> {
  if (!signals.hasLiveSignals) return [];
  const ai = await synthesizeEditorialAboutSuggestionsWithLlm(signals, written);
  if (ai && ai.length >= 2) return ai;
  return buildDeterministicEditorialAboutSuggestions(signals, written);
}