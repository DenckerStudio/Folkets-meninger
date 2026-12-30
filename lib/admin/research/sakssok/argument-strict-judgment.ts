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
  judgments: StrictArgumentJudgment[];
};

export function buildStrictArgumentJudgmentPrompt(input: {
  problemStatement: string;
  argumentProposition: string;
  title: string;
  candidates: ArgumentJudgmentCandidate[];
}): string {
  const lines = input.candidates.map(
    (arg, i) =>
      `${i + 1}. [utkast:${arg.stance}] ${arg.quote.slice(0, 320)}${arg.holder ? ` (${arg.holder})` : ''}`,
  );
  return `Du skal vurdere om sitater er reelle argumenter for/mot en konkret proposisjon.

Steg 1 (i JSON-feltene): Formuler den konkrete ja/nei-proposisjonen og det spesifikke subjectet brukeren spør om — ikke bare den brede kategorien (f.eks. «godkjenning av Tesla FSD i Norge», ikke generelle førerstøttesystemer; «bompenger som finansierings-/innkrevingsordning», ikke generelle veiprosjekter).

Steg 2: Vurder hvert sitat isolert (andre sitater påvirker ikke).
Sett addresses_proposition=true bare når sitatets hovedpoeng er et normativt argument for eller mot nettopp den proposisjonen/subjectet.
Sett addresses_proposition=false og stance="none" for:
- utsagn om en bredere kategori enn subjectet (generelle førerstøttesystemer når subject er godkjenning av ett konkret produkt)
- bakgrunnsfakta, rene tekniske forklaringer eller tidslinjer
- reklame for infrastruktur/nytte der ordningen som er subject ikke er det som begrunnes (f.eks. «veien blir tryggere» uten stilling til bompenger som finansiering)

Sett addresses_proposition=true når sitatet tar stilling til subject-ordningen selv: nødvendighet, rimelighet, legitimitet, utforming, innkreving eller praktiske reguleringer som er del av ordningen (f.eks. timesregler knyttet til bom/passering) — selv om infrastruktur også nevnes i samme setning.

Når addresses_proposition=true: stance="for" eller "against" relativt til ja-svar på proposisjonen. Ellers stance="none".
Oppgi alltid ett judgment-objekt per sitatnummer n i listen.

Brukerens søk: «${input.problemStatement.slice(0, 200)}»
Spørsmål: «${input.argumentProposition.slice(0, 200)}»
Kilde: ${input.title.slice(0, 120)}

Svar KUN med JSON:
{"proposition":"...","specific_subject":"...","judgments":[{"n":1,"addresses_proposition":true|false,"stance":"for"|"against"|"none"}]}

Sitater:
${lines.join('\n')}`;
}

export function parseStrictArgumentJudgmentJson(
  raw: string,
  candidateCount: number,
): StrictArgumentJudgmentResult | null {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  let parsed: {
    proposition?: string;
    specific_subject?: string;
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
  return { proposition, specific_subject, judgments };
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
  const prompt = buildStrictArgumentJudgmentPrompt({
    problemStatement: input.problemStatement,
    argumentProposition: input.argumentProposition,
    title: input.title,
    candidates: input.candidates,
  });
  const raw = await generateWithAnswerLlm(prompt, {
    timeoutMs: 60_000,
    formatJson: true,
    temperature: 0,
    numPredict: 700,
    fetchImpl: llm.fetchImpl,
  });
  const parsed = parseStrictArgumentJudgmentJson(raw, input.candidates.length);
  if (!parsed) return [];
  return applyStrictArgumentJudgments(
    input.candidates,
    parsed,
    input.sourceText.trim().slice(0, 12_000),
  );
}