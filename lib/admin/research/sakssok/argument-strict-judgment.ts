import { generateWithAnswerLlm } from '@/lib/blog/answer-llm';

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

const STRICT_JUDGMENT_CHUNK_SIZE = 12;

export function buildJudgmentContextPrompt(input: {
  problemStatement: string;
  argumentProposition: string;
  title: string;
  sourceExcerpt: string;
}): string {
  return `Formuler proposisjon, specific subject og virkeområde for et ja/nei-spørsmål.

Ikke bare en bred kategori (f.eks. «avgift på engangsplastposer i butikk», ikke plast generelt; «offentlig tilskuddsordning for fjernvarme», ikke generell energipolitikk).
Virkeområde: hva tiltaket i praksis regulerer eller rammer.

Brukerens søk: «${input.problemStatement.slice(0, 200)}»
Spørsmål: «${input.argumentProposition.slice(0, 200)}»
Kilde: ${input.title.slice(0, 120)}

Kontekst fra kilden (utdrag):
${input.sourceExcerpt.slice(0, 4_000)}

Svar KUN med JSON:
{"proposition":"...","specific_subject":"...","scope":"..."}`;
}

export function parseJudgmentContextJson(raw: string): JudgmentContext | null {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  let parsed: { proposition?: string; specific_subject?: string; scope?: string };
  try {
    parsed = JSON.parse(jsonMatch[0]) as typeof parsed;
  } catch {
    return null;
  }
  const proposition =
    typeof parsed.proposition === 'string' ? parsed.proposition.trim().slice(0, 220) : '';
  const specific_subject =
    typeof parsed.specific_subject === 'string'
      ? parsed.specific_subject.trim().slice(0, 220)
      : '';
  const scope = typeof parsed.scope === 'string' ? parsed.scope.trim().slice(0, 220) : '';
  if (!proposition || !specific_subject) return null;
  return { proposition, specific_subject, scope };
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
    : `Steg 1 (i JSON-feltene): Formuler den konkrete ja/nei-proposisjonen, det spesifikke subjectet brukeren spør om (forankret i søket og spørsmålet under, ikke i generiske ord i sitatene), og virkeområde — ikke bare den brede kategorien (f.eks. «avgift på engangsplastposer i butikk», ikke plast generelt; «offentlig tilskuddsordning for fjernvarme», ikke generell energipolitikk). Virkeområde: hva tiltaket i praksis regulerer eller rammer.

`;

  const jsonShape = input.context
    ? '{"judgments":[{"n":1,"addresses_proposition":true|false,"stance":"for"|"against"|"none"}]}'
    : '{"proposition":"...","specific_subject":"...","scope":"...","judgments":[{"n":1,"addresses_proposition":true|false,"stance":"for"|"against"|"none"}]}';

  return `Du skal vurdere om sitater er reelle argumenter for/mot en konkret proposisjon.

${contextBlock}${step1}Steg 2: Vurder hvert sitat isolert (andre sitater påvirker ikke).
Sett addresses_proposition=true bare når sitatets hovedpoeng er et normativt argument for eller mot nettopp den proposisjonen/subjectet.
Sett addresses_proposition=false og stance="none" for:
- utsagn om en bredere kategori enn subjectet (generelle førerstøttesystemer eller «slike systemer» når subject er godkjenning av ett konkret produkt eller én navngitt løsning)
- bakgrunnsfakta, rene tekniske forklaringer eller tidslinjer
- normativ ros eller kritikk av noe annet enn subject eller virkeområdet (f.eks. veinytte eller trygghetsgevinst uten stilling til finansierings- eller innkrevingsordningen spørsmålet gjelder)

Sett addresses_proposition=true når sitatet tar stilling til subject-ordningen selv: nødvendighet, rimelighet, legitimitet, utforming, innkreving eller praktiske reguleringer som er del av ordningen (f.eks. tids- eller passeringregler knyttet til ordningen) — selv om infrastruktur også nevnes i samme setning.
Når sitatet knytter innkreving/betaling til uferdig leveranse, urimelig belastning eller tap av legitimitet for ordningen, er det addresses_proposition=true (ikke bare omtale av veistandard).

Sett også addresses_proposition=true ved normative konsekvensargument: argumenter om hvordan vedtak eller avslag påvirker aktører, kommunikasjonskanaler eller finansiering av lovlig virksomhet innenfor virkeområdet, når poenget er en direkte konsekvens av selve tiltaket — ikke generell bakgrunn uten kobling til tiltaket.
Sett addresses_proposition=true når sitatet avviser et forbud eller restriksjon på markedsføring ved å vise til verdi av lovlig informasjon, synlighet eller inntekter til frivillige aktiviteter som tiltaket ville begrense.

Når addresses_proposition=true: stance="for" eller "against" relativt til ja-svar på proposisjonen. Ellers stance="none".
Oppgi alltid ett judgment-objekt per sitatnummer n i listen.

Brukerens søk: «${input.problemStatement.slice(0, 200)}»
Spørsmål: «${input.argumentProposition.slice(0, 200)}»
Kilde: ${input.title.slice(0, 120)}
${input.sourceExcerpt ? `\nKontekst fra kilden (utdrag):\n${input.sourceExcerpt.slice(0, 4_000)}\n` : ''}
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
  const promptSourceExcerpt =
    sourceExcerpt.length > 900 ? sourceExcerpt : undefined;
  let sharedContext: JudgmentContext | undefined;
  const allJudgments: StrictArgumentJudgment[] = [];

  for (let offset = 0; offset < input.candidates.length; offset += STRICT_JUDGMENT_CHUNK_SIZE) {
    const chunk = input.candidates.slice(offset, offset + STRICT_JUDGMENT_CHUNK_SIZE);
    const prompt = buildStrictArgumentJudgmentPrompt({
      problemStatement: input.problemStatement,
      argumentProposition: input.argumentProposition,
      title: input.title,
      candidates: chunk,
      context: sharedContext,
      sourceExcerpt: promptSourceExcerpt,
    });
    const numPredict = Math.min(1_200, 200 + chunk.length * 80);
    let parsed: StrictArgumentJudgmentResult | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const raw = await generateWithAnswerLlm(prompt, {
        timeoutMs: 90_000,
        formatJson: true,
        temperature: 0,
        numPredict,
        fetchImpl: llm.fetchImpl,
      });
      parsed = parseStrictArgumentJudgmentJson(raw, chunk.length, Boolean(sharedContext));
      if (parsed && parsed.judgments.length >= 1) break;
    }
    if (!parsed) continue;

    if (!sharedContext) {
      sharedContext = {
        proposition: parsed.proposition.trim() || input.argumentProposition.slice(0, 220),
        specific_subject: parsed.specific_subject.trim() || input.problemStatement.slice(0, 220),
        scope: parsed.scope?.trim() ?? '',
      };
    }

    for (const j of parsed.judgments) {
      allJudgments.push({ ...j, n: offset + j.n });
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