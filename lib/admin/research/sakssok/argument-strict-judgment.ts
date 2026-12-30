import { generateWithAnswerLlm } from '@/lib/blog/answer-llm';
import { formatPropositionSubjectHint } from '@/lib/admin/research/sakssok/proposition-subject';

export type StrictJudgmentLlmOptions = {
  fetchImpl?: typeof fetch;
};

export type ArgumentJudgmentCandidate = {
  quote: string;
  stance: 'for' | 'against';
  holder?: string;
};

export type StrictArgumentJudgment = {
  n: number;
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
const STRICT_JUDGMENT_CHUNK_CONCURRENCY = 2;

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
] as const;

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
    : `Steg 1 (i JSON-feltene): Formuler den konkrete ja/nei-proposisjonen, det spesifikke subjectet (forankret i brukerens søk og spørsmål under — ikke i vage betegnelser sitatene bruker), og virkeområde: hva tiltaket i praksis regulerer eller rammer.

`;

  const jsonShape = input.context
    ? '{"judgments":[{"n":1,"addresses_proposition":true|false,"stance":"for"|"against"|"none"}]}'
    : '{"proposition":"...","specific_subject":"...","scope":"...","judgments":[{"n":1,"addresses_proposition":true|false,"stance":"for"|"against"|"none"}]}';

  return `Du skal vurdere om sitater er reelle argumenter for/mot en konkret proposisjon.

${contextBlock}${step1}Steg 2: Vurder hvert sitat isolert (andre sitater påvirker ikke).
Sett addresses_proposition=true bare når sitatets hovedpoeng er et normativt argument for eller mot nettopp proposisjonen/subjectet.
Sett addresses_proposition=false og stance="none" for:
(a) Utsagn der hovedbudskapet gjelder en bredere kategori eller generisk klasse — inkludert vage betegnelser som «slike», «systemene» eller «de» uten tydelig peker til specific subject fra søket/spørsmålet — med mindre sitatet likevel normativt gjelder nettopp subject.
(b) Normativ ros eller kritikk av andre goder, tiltak eller ordninger enn subject, når poenget ikke er en direkte konsekvens av vedtaket om subject.
(c) Bakgrunnsfakta, rene tekniske forklaringer eller tidslinjer uten normativt innhold.
(d) Utsagn om andre land, andre saker eller andre vedtaksprosesser uten normativ kobling til proposisjonen om subject her.

Sett addresses_proposition=true når sitatet:
- tar stilling til om subject eller virkeområdet er nødvendig, rimelig, legitimt eller riktig utformet;
- kritiserer eller forsvarer utforming, gjennomføring, delregler eller unntak som inngår i subject;
- argumenterer med konsekvenser, risiko, trygghet eller byrde som følger av vedtak eller avslag om subject, for aktører innenfor virkeområdet (inkludert generelle risikovurderinger som normativ grunn til å avvise eller begrense subject);
- avviser subject ved å vise til verdi eller nødvendighet av kanaler, ordninger eller inntekter som subject ville innskrenke eller fjerne.

Når addresses_proposition=true: stance="for" eller "against" relativt til ja-svar på proposisjonen. Ellers stance="none".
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
    const addresses_proposition = row.addresses_proposition === true;
    const s = (row.stance ?? '').toString().trim().toLowerCase();
    const stance: StrictArgumentJudgment['stance'] =
      s === 'for' || s === 'against' || s === 'none' ? s : 'none';
    judgments.push({ n, addresses_proposition, stance });
  }
  if (judgments.length === 0) return null;
  if (contextFixed) {
    return { proposition: '', specific_subject: '', judgments };
  }
  return { proposition, specific_subject, scope, judgments };
}

export function applyStrictArgumentJudgments(
  candidates: ArgumentJudgmentCandidate[],
  result: StrictArgumentJudgmentResult,
  sourceText: string,
): ArgumentJudgmentCandidate[] {
  const byN = new Map(result.judgments.map((j) => [j.n, j]));
  const out: ArgumentJudgmentCandidate[] = [];
  candidates.forEach((arg, idx) => {
    const j = byN.get(idx + 1);
    if (!j?.addresses_proposition) return;
    if (j.stance !== 'for' && j.stance !== 'against') return;
    out.push({ ...arg, stance: j.stance });
  });
  return out;
}

async function judgeArgumentChunkWithStrictLocalAi(
  input: {
    problemStatement: string;
    argumentProposition: string;
    title: string;
    candidates: ArgumentJudgmentCandidate[];
    offset: number;
    context?: JudgmentContext;
    sourceExcerpt: string;
  },
  llm: StrictJudgmentLlmOptions,
): Promise<StrictArgumentJudgmentResult | null> {
  const chunk = input.candidates;
  const prompt = buildStrictArgumentJudgmentPrompt({
    problemStatement: input.problemStatement,
    argumentProposition: input.argumentProposition,
    title: input.title,
    candidates: chunk,
    context: input.context,
    sourceExcerpt: input.sourceExcerpt,
  });
  const numPredict = Math.min(1_200, 200 + chunk.length * 80);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const raw = await generateWithAnswerLlm(prompt, {
      timeoutMs: 90_000,
      formatJson: true,
      temperature: 0,
      numPredict,
      fetchImpl: llm.fetchImpl,
    });
    const parsed = parseStrictArgumentJudgmentJson(raw, chunk.length, Boolean(input.context));
    if (parsed && parsed.judgments.length >= 1) {
      return {
        ...parsed,
        judgments: parsed.judgments.map((j) => ({ ...j, n: input.offset + j.n })),
      };
    }
  }
  return null;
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
  let sharedContext: JudgmentContext | undefined;
  const allJudgments: StrictArgumentJudgment[] = [];

  const chunkOffsets: number[] = [];
  for (let offset = 0; offset < input.candidates.length; offset += STRICT_JUDGMENT_CHUNK_SIZE) {
    chunkOffsets.push(offset);
  }

  const firstOffset = chunkOffsets[0] ?? 0;
  const firstChunk = input.candidates.slice(firstOffset, firstOffset + STRICT_JUDGMENT_CHUNK_SIZE);
  const firstParsed = await judgeArgumentChunkWithStrictLocalAi(
    {
      ...input,
      candidates: firstChunk,
      offset: firstOffset,
      sourceExcerpt,
    },
    llm,
  );
  if (firstParsed) {
    sharedContext = {
      proposition: firstParsed.proposition.trim() || input.argumentProposition.slice(0, 220),
      specific_subject: firstParsed.specific_subject.trim() || input.problemStatement.slice(0, 220),
      scope: firstParsed.scope?.trim() ?? '',
    };
    allJudgments.push(...firstParsed.judgments);
  }

  const restOffsets = chunkOffsets.slice(1);
  for (let i = 0; i < restOffsets.length; i += STRICT_JUDGMENT_CHUNK_CONCURRENCY) {
    const batch = restOffsets.slice(i, i + STRICT_JUDGMENT_CHUNK_CONCURRENCY);
    const parsedBatch = await Promise.all(
      batch.map(async (offset) =>
        judgeArgumentChunkWithStrictLocalAi(
          {
            ...input,
            candidates: input.candidates.slice(offset, offset + STRICT_JUDGMENT_CHUNK_SIZE),
            offset,
            context: sharedContext,
            sourceExcerpt,
          },
          llm,
        ),
      ),
    );
    for (const parsed of parsedBatch) {
      if (parsed) allJudgments.push(...parsed.judgments);
    }
  }

  if (allJudgments.length === 0) return [];

  const merged: StrictArgumentJudgmentResult = {
    proposition: sharedContext?.proposition ?? input.argumentProposition.slice(0, 220),
    specific_subject: sharedContext?.specific_subject ?? input.problemStatement.slice(0, 220),
    scope: sharedContext?.scope,
    judgments: allJudgments,
  };
  return applyStrictArgumentJudgments(input.candidates, merged, sourceExcerpt);
}