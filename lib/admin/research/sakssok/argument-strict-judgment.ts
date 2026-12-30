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

export function buildStrictArgumentJudgmentPrompt(input: {
  problemStatement: string;
  argumentProposition: string;
  title: string;
  candidates: ArgumentJudgmentCandidate[];
  sourceExcerpt?: string;
  continueSameSource?: boolean;
}): string {
  const lines = input.candidates.map(
    (arg, i) =>
      `${i + 1}. [utkast:${arg.stance}] ${arg.quote.slice(0, 320)}${arg.holder ? ` (${arg.holder})` : ''}`,
  );
  return `Du skal vurdere om sitater er reelle argumenter for/mot en konkret proposisjon.

Steg 1 (i JSON-feltene): Formuler den konkrete ja/nei-proposisjonen, det spesifikke subjectet og virkeområde (hva tiltaket regulerer) — ikke bare en bred kategori (f.eks. «avgift på engangsplastposer i butikk», ikke plast generelt; «offentlig tilskuddsordning for fjernvarme», ikke generell energipolitikk).

Steg 2: Vurder hvert sitat isolert mot specific_subject og virkeområde fra Steg 1 — ikke en bredere kategori.
Sett addresses_proposition=true bare når sitatets hovedpoeng er et normativt argument for eller mot nettopp den proposisjonen/subjectet.
Sett addresses_proposition=false og stance="none" for:
- utsagn om en bredere kategori enn subjectet (hele en produkt- eller teknologiklasse når spørsmålet er godkjenning av ett konkret system/produkt)
- bakgrunnsfakta, rene tekniske forklaringer eller tidslinjer
- normativ ros eller kritikk av noe annet enn subject/virkeområdet (f.eks. veistandard uten stilling til finansierings- eller innkrevingsordningen spørsmålet gjelder)

Sett addresses_proposition=true når sitatet tar stilling til subject-ordningen selv: nødvendighet, rimelighet, legitimitet, utforming, innkreving eller praktiske reguleringer som er del av ordningen (f.eks. passeringstider knyttet til innkreving) — selv om infrastruktur også nevnes i samme setning.

Sett også addresses_proposition=true ved normative konsekvensargument: argumenter om hvordan vedtak eller avslag påvirker aktører eller kanaler innenfor virkeområdet (f.eks. at sponsing eller synlighet er verdifull eller trues), når poenget er en konsekvens av selve tiltaket — ikke generell bakgrunn uten kobling til tiltaket. I en forbud-debatt: «denne sponsingen»/«den er … verdifull» om synlighet eller sponsing regnes som konsekvensargument.

Når addresses_proposition=true: stance="for" eller "against" relativt til ja-svar på proposisjonen. Ellers stance="none".
Oppgi alltid ett judgment-objekt per sitatnummer n i listen.

Brukerens søk: «${input.problemStatement.slice(0, 200)}»
Spørsmål: «${input.argumentProposition.slice(0, 200)}»
Kilde: ${input.title.slice(0, 120)}
${input.sourceExcerpt ? `\nKontekst fra kilden (utdrag):\n${input.sourceExcerpt.slice(0, 2_000)}\n` : ''}${input.continueSameSource ? 'Sitatene er fortsettelse fra samme kilde og debatt; pronomen viser til samme tema.\n' : ''}
Svar KUN med JSON:
{"proposition":"...","specific_subject":"...","judgments":[{"n":1,"addresses_proposition":true|false,"stance":"for"|"against"|"none"}]}

Sitater:
${lines.join('\n')}`;
}

export function buildStrictArgumentJudgmentPromptWithFrame(input: {
  frame: PropositionFrame;
  title: string;
  candidates: ArgumentJudgmentCandidate[];
  numberingOffset?: number;
}): string {
  const offset = input.numberingOffset ?? 0;
  const lines = input.candidates.map(
    (arg, i) =>
      `${i + 1}. [utkast:${arg.stance}] ${arg.quote.slice(0, 320)}${arg.holder ? ` (${arg.holder})` : ''}`,
  );
  return `Du skal vurdere om sitater er reelle argumenter for/mot en konkret proposisjon.

Allerede fastlagt:
- Proposisjon: «${input.frame.proposition}»
- Specific subject: «${input.frame.specific_subject}»
- Virkeområde: «${input.frame.scope || 'se spørsmål'}»

Kilde: ${input.title.slice(0, 120)}

Vurder hvert sitat isolert mot specific_subject og virkeområde — ikke en bredere kategori.
Sett addresses_proposition=true bare når sitatets hovedpoeng er et normativt argument for eller mot proposisjonen/subjectet.
Sett addresses_proposition=false og stance="none" for:
- utsagn om en bredere kategori enn subjectet (hele en produkt- eller teknologiklasse når spørsmålet er godkjenning av ett konkret system/produkt)
- bakgrunnsfakta, rene tekniske forklaringer eller tidslinjer
- normativ ros eller kritikk av noe annet enn subject/virkeområdet (f.eks. veistandard uten stilling til finansierings- eller innkrevingsordningen)

Sett addresses_proposition=true når sitatet tar stilling til subject-ordningen: nødvendighet, rimelighet, legitimitet, utforming, innkreving eller praktiske reguleringer som er del av ordningen — selv om infrastruktur også nevnes.

Sett også addresses_proposition=true ved normative konsekvensargument innenfor virkeområdet: hvordan vedtak eller avslag påvirker aktører eller kanaler tiltaket regulerer (f.eks. at sponsing eller synlighet er verdifull eller trues), når poenget er en konsekvens av selve tiltaket. «Denne sponsingen»/«den er … verdifull» i en forbud-debatt regnes som konsekvensargument.

Når addresses_proposition=true: stance="for" eller "against" relativt til ja-svar på proposisjonen. Ellers stance="none".
Oppgi alltid ett judgment-objekt per sitatnummer n i listen.

Svar KUN med JSON:
{"judgments":[{"n":1,"addresses_proposition":true|false,"stance":"for"|"against"|"none"}]}

Sitater:
${lines.join('\n')}`;
}

function parseJudgmentsOnlyJson(
  raw: string,
  candidateCount: number,
  numberingOffset: number,
): StrictArgumentJudgment[] {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return [];
  let parsed: { judgments?: Array<{ n?: number; addresses_proposition?: boolean; stance?: string }> };
  try {
    parsed = JSON.parse(jsonMatch[0]) as typeof parsed;
  } catch {
    return [];
  }
  if (!Array.isArray(parsed.judgments)) return [];
  const judgments: StrictArgumentJudgment[] = [];
  for (const row of parsed.judgments) {
    const localN = typeof row.n === 'number' ? row.n : Number(row.n);
    if (!Number.isFinite(localN) || localN < 1 || localN > candidateCount) continue;
    const n = numberingOffset + localN;
    const addresses_proposition = row.addresses_proposition === true;
    const s = (row.stance ?? '').toString().trim().toLowerCase();
    const stance: StrictArgumentJudgment['stance'] =
      s === 'for' || s === 'against' || s === 'none' ? s : 'none';
    judgments.push({ n, addresses_proposition, stance });
  }
  return judgments;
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

async function resolvePropositionFrame(
  input: {
    problemStatement: string;
    argumentProposition: string;
    title: string;
  },
  llm: StrictJudgmentLlmOptions,
): Promise<PropositionFrame | null> {
  const raw = await generateWithAnswerLlm(buildPropositionFramePrompt(input), {
    timeoutMs: 45_000,
    formatJson: true,
    temperature: 0,
    numPredict: 280,
    fetchImpl: llm.fetchImpl,
  });
  return parsePropositionFrameJson(raw);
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

  const candidateCount = input.candidates.length;
  const chunkSize = 4;
  const sourceExcerpt = input.sourceText.trim().slice(0, 12_000);
  const allJudgments: StrictArgumentJudgment[] = [];
  let lastProposition = '';
  let lastSubject = '';

  for (let offset = 0; offset < candidateCount; offset += chunkSize) {
    const chunk = input.candidates.slice(offset, offset + chunkSize);
    const prompt = buildStrictArgumentJudgmentPrompt({
      problemStatement: input.problemStatement,
      argumentProposition: input.argumentProposition,
      title: input.title,
      candidates: chunk,
      sourceExcerpt: offset === 0 ? sourceExcerpt : undefined,
      continueSameSource: offset > 0,
    });
    let numPredict = Math.min(1_600, 400 + chunk.length * 120);
    let chunkParsed: StrictArgumentJudgmentResult | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const raw = await generateWithAnswerLlm(prompt, {
        timeoutMs: 90_000,
        formatJson: true,
        temperature: 0,
        numPredict,
        fetchImpl: llm.fetchImpl,
      });
      chunkParsed = parseStrictArgumentJudgmentJson(raw, chunk.length);
      if (
        chunkParsed &&
        chunkParsed.judgments.length >= chunk.length &&
        new Set(chunkParsed.judgments.map((j) => j.n)).size >= chunk.length
      ) {
        break;
      }
      numPredict = Math.min(2_000, numPredict + 400);
    }
    if (!chunkParsed) return [];
    lastProposition = chunkParsed.proposition || lastProposition;
    lastSubject = chunkParsed.specific_subject || lastSubject;
    for (const j of chunkParsed.judgments) {
      allJudgments.push({ ...j, n: offset + j.n });
    }
  }

  const parsed: StrictArgumentJudgmentResult = {
    proposition: lastProposition,
    specific_subject: lastSubject,
    judgments: allJudgments,
  };
  return applyStrictArgumentJudgments(
    input.candidates,
    parsed,
    input.sourceText.trim().slice(0, 12_000),
  );
}