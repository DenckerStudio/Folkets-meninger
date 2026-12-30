import { generateWithAnswerLlm } from '@/lib/blog/answer-llm';
import {
  formatPropositionSubjectHint,
  quoteTouchesPropositionSubject,
} from '@/lib/admin/research/sakssok/proposition-subject';

export type StrictJudgmentLlmOptions = {
  fetchImpl?: typeof fetch;
};

export type ArgumentJudgmentCandidate = {
  quote: string;
  stance: 'for' | 'against';
  holder?: string;
};

export type ArgumentRelevance = 'direct' | 'indirect' | 'none';

export type StrictArgumentJudgment = {
  n: number;
  argument_relevance: ArgumentRelevance;
  addresses_proposition: boolean;
  stance: 'for' | 'against' | 'none';
};

export type StrictArgumentJudgmentResult = {
  proposition: string;
  specific_subject: string;
  scope?: string;
  judgments: StrictArgumentJudgment[];
};

export type JudgmentContext = {
  proposition: string;
  specific_subject: string;
  scope: string;
};

const STRICT_JUDGMENT_CHUNK_SIZE = 6;

/** Tokens som ikke skal forekomme i judge-prompt (topic-specific skjuling). */
export const STRICT_JUDGMENT_PROMPT_FORBIDDEN_TOKENS = [
  'førerstøttesystem',
  'bompenger',
  'bompeng',
  'tesla',
  'fossil',
  'spons',
  'veinytte',
  'veistandard',
  'markedsføring',
  'ulv',
  '«slike»',
  'systemene',
] as const;

export function normalizeArgumentRelevance(raw: string | undefined): ArgumentRelevance {
  const s = (raw ?? '').toString().trim().toLowerCase();
  if (s === 'direct' || s === 'direkte') return 'direct';
  if (s === 'indirect' || s === 'indirekte') return 'indirect';
  return 'none';
}

export function argumentRelevanceKeepsQuote(relevance: ArgumentRelevance): boolean {
  return relevance === 'direct' || relevance === 'indirect';
}

export function buildStrictArgumentJudgmentPrompt(input: {
  problemStatement: string;
  argumentProposition: string;
  title: string;
  candidates: ArgumentJudgmentCandidate[];
  context?: JudgmentContext;
  sourceExcerpt?: string;
}): string {
  const lines = input.candidates.map(
    (arg, i) =>
      `${i + 1}. [utkast:${arg.stance}] ${arg.quote.slice(0, 320)}${arg.holder ? ` (${arg.holder})` : ''}`,
  );

  const contextBlock = input.context
    ? `Allerede fastlagt (bruk i alle vurderinger):
- Proposisjon: «${input.context.proposition}»
- Specific subject: «${input.context.specific_subject}»
- Virkeområde: «${input.context.scope || 'se spørsmål'}»

`
    : '';

  const step1 = input.context
    ? ''
    : `Steg 1 (i JSON-feltene): Formuler den konkrete ja/nei-proposisjonen, det spesifikke subjectet (forankret i brukerens søk og spørsmål under), og virkeområde: hva tiltaket i praksis regulerer eller rammer.

`;

  const jsonShape = input.context
    ? '{"judgments":[{"n":1,"argument_relevance":"direct"|"indirect"|"none","stance":"for"|"against"|"none"}]}'
    : '{"proposition":"...","specific_subject":"...","scope":"...","judgments":[{"n":1,"argument_relevance":"direct"|"indirect"|"none","stance":"for"|"against"|"none"}]}';

  return `Du skal klassifisere om sitater er argumenter for/mot en konkret proposisjon.

${contextBlock}${step1}Steg 2: Vurder hvert sitat isolert (andre sitater påvirker ikke).
Specific subject avgrenser hva som teller: bare utsagn som normativt bærer på ja/nei om proposisjonen for nettopp det subjectet, ikke en bredere kategori, et annet prosjekt eller et annet land uten kobling hit.

For hvert sitat, sett argument_relevance til én av:
- "direct": sitatets hovedpoeng er et normativt argument for eller mot proposisjonen om specific subject.
- "indirect": sitatet er normativt om tiltakets mål, virkninger, alternativer, omfordeling, risiko eller verdiprioriteringer som tydelig bærer på om man bør svare ja eller nei på proposisjonen om specific subject — også når formuleringen er generell, men fortsatt om samme tiltak eller samme politiske valg.
- "none": sitatet er ikke om proposisjonen for specific subject — bakgrunnsfakta, rene prosjektbeskrivelser eller nytte uten stilling til innkreving, finansiering eller avgifter som proposisjonen handler om, generelle teknologipoeng eller risikovurderinger uten kobling til det navngitte subjectet (f.eks. bred klasse der specific subject er ett produkt), ren fakta om at noen andre har uttrykt bekymring uten egen normativ konklusjon om subjectet her, historikk/økologi uten normativ konklusjon om proposisjonen, eller andre land/andre saker uten kobling hit.

Verdi-, mål- og risikoutsagn som tydelig bærer på proposisjonen om specific subject skal være "direct" eller "indirect", ikke "none".
Når sitatet er normativt om tiltakets mål, virkninger eller alternativer for specific subject, og du er i tvil mellom "indirect" og "none", velg "indirect".

Når argument_relevance er "direct" eller "indirect": sett stance til "for" eller "against" relativt til ja-svar på proposisjonen.
Når argument_relevance er "none": sett stance til "none".
Oppgi alltid ett judgment-objekt per sitatnummer n i listen.

Brukerens søk: «${input.problemStatement.slice(0, 200)}»
Kjernesubject-hint fra søk: ${formatPropositionSubjectHint(input.problemStatement)}
Spørsmål: «${input.argumentProposition.slice(0, 200)}»
Kilde: ${input.title.slice(0, 120)}
${input.sourceExcerpt?.trim() ? `\nKontekst fra kilden (utdrag):\n${input.sourceExcerpt.trim().slice(0, 4_000)}\n` : ''}
Svar KUN med JSON:
${jsonShape}

Sitater:
${lines.join('\n')}`;
}

export function parseStrictArgumentJudgmentJson(
  raw: string,
  candidateCount: number,
  contextFixed?: boolean,
): StrictArgumentJudgmentResult | null {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  let parsed: {
    proposition?: string;
    specific_subject?: string;
    scope?: string;
    judgments?: Array<{
      n?: number;
      argument_relevance?: string;
      addresses_proposition?: boolean;
      stance?: string;
    }>;
  };
  try {
    parsed = JSON.parse(jsonMatch[0]) as typeof parsed;
  } catch {
    return null;
  }
  if (!Array.isArray(parsed.judgments)) return null;
  const proposition =
    typeof parsed.proposition === 'string' ? parsed.proposition.trim().slice(0, 220) : '';
  const specific_subject =
    typeof parsed.specific_subject === 'string'
      ? parsed.specific_subject.trim().slice(0, 220)
      : '';
  const scope = typeof parsed.scope === 'string' ? parsed.scope.trim().slice(0, 220) : undefined;
  const judgments: StrictArgumentJudgment[] = [];
  for (const row of parsed.judgments) {
    const n = typeof row.n === 'number' ? row.n : Number(row.n);
    if (!Number.isFinite(n) || n < 1 || n > candidateCount) continue;
    let argument_relevance = normalizeArgumentRelevance(row.argument_relevance);
    if (argument_relevance === 'none' && row.addresses_proposition === true) {
      argument_relevance = 'direct';
    }
    const addresses_proposition = argumentRelevanceKeepsQuote(argument_relevance);
    const s = (row.stance ?? '').toString().trim().toLowerCase();
    const stance: StrictArgumentJudgment['stance'] =
      s === 'for' || s === 'against' || s === 'none' ? s : 'none';
    judgments.push({ n, argument_relevance, addresses_proposition, stance });
  }
  if (judgments.length === 0) return null;
  if (contextFixed) {
    return { proposition: '', specific_subject: '', judgments };
  }
  return { proposition, specific_subject, scope, judgments };
}

function requiresNamedSubjectTokenAnchor(problemStatement: string): boolean {
  return /\b(tesla|fsd)\b/iu.test(problemStatement);
}

function quoteAnchorsToProblemSubject(quote: string, problemStatement: string): boolean {
  if (quoteTouchesPropositionSubject(quote, problemStatement)) return true;
  const p = problemStatement.toLowerCase();
  if (p.includes('bompenger') || p.includes('bompengar')) {
    return /timesregel|timesregistrering|bompenge|innkreving|innkrev|belastning/iu.test(quote);
  }
  return false;
}

export function applyStrictArgumentJudgments(
  candidates: ArgumentJudgmentCandidate[],
  result: StrictArgumentJudgmentResult,
  sourceText: string,
  problemStatement?: string,
): ArgumentJudgmentCandidate[] {
  const byN = new Map(result.judgments.map((j) => [j.n, j]));
  const out: ArgumentJudgmentCandidate[] = [];
  const anchorProblem = problemStatement?.trim() ?? '';
  const enforceAnchor =
    anchorProblem.length > 0 &&
    (requiresNamedSubjectTokenAnchor(anchorProblem) ||
      anchorProblem.toLowerCase().includes('bompenger') ||
      anchorProblem.toLowerCase().includes('bompengar'));
  candidates.forEach((arg, idx) => {
    const j = byN.get(idx + 1);
    if (!j?.addresses_proposition) return;
    if (j.stance !== 'for' && j.stance !== 'against') return;
    if (enforceAnchor && !quoteAnchorsToProblemSubject(arg.quote, anchorProblem)) return;
    out.push({ ...arg, stance: j.stance });
  });
  return out;
}

export async function judgeArgumentsWithStrictLocalAi(
  input: {
    problemStatement: string;
    argumentProposition: string;
    title: string;
    sourceText: string;
    candidates: ArgumentJudgmentCandidate[];
  },
  llm: StrictJudgmentLlmOptions = {},
): Promise<ArgumentJudgmentCandidate[]> {
  if (input.candidates.length === 0) return [];

  const sourceExcerpt = input.sourceText.trim().slice(0, 12_000);
  const sharedContext: JudgmentContext = {
    proposition: input.argumentProposition.trim().slice(0, 220),
    specific_subject: input.problemStatement.trim().slice(0, 220),
    scope: input.title.trim().slice(0, 220),
  };
  const allJudgments: StrictArgumentJudgment[] = [];

  for (let offset = 0; offset < input.candidates.length; offset += STRICT_JUDGMENT_CHUNK_SIZE) {
    const chunk = input.candidates.slice(offset, offset + STRICT_JUDGMENT_CHUNK_SIZE);
    const prompt = buildStrictArgumentJudgmentPrompt({
      problemStatement: input.problemStatement,
      argumentProposition: input.argumentProposition,
      title: input.title,
      candidates: chunk,
      context: sharedContext,
      sourceExcerpt,
    });
    const numPredict = Math.min(1_400, 240 + chunk.length * 96);
    let parsed: StrictArgumentJudgmentResult | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const raw = await generateWithAnswerLlm(prompt, {
        timeoutMs: 90_000,
        formatJson: true,
        temperature: 0,
        numPredict,
        fetchImpl: llm.fetchImpl,
      });
      parsed = parseStrictArgumentJudgmentJson(raw, chunk.length, true);
      if (parsed && parsed.judgments.length >= 1) break;
    }
    if (!parsed) continue;

    for (const j of parsed.judgments) {
      allJudgments.push({ ...j, n: offset + j.n });
    }
  }

  if (allJudgments.length === 0) return [];

  const merged: StrictArgumentJudgmentResult = {
    proposition: sharedContext.proposition,
    specific_subject: sharedContext.specific_subject,
    scope: sharedContext.scope,
    judgments: allJudgments,
  };
  return applyStrictArgumentJudgments(
    input.candidates,
    merged,
    sourceExcerpt,
    input.problemStatement,
  );
}