// Ett atomisk spørsmål per kilde og felt. Kun syntetiske saker.
export const sources = {
  forslag: "Representant A fra Fjordlista foreslår 12 millioner kroner til ferjer. Saken er ikke ferdigbehandlet.",
  protokoll: "Stortinget vedtok 8 millioner kroner til ferjer.",
  varsel: "Ferjetilbudet skal diskuteres.",
}

type Answer = { value: string; source: string; quote: string } | null
type Gold = { source: string; value: string; quote: string } | null

const proposal = "Representant A fra Fjordlista foreslår 12 millioner kroner til ferjer."
export const gold = {
  aktør: { source: "forslag", value: "Representant A", quote: proposal },
  parti: { source: "forslag", value: "Fjordlista", quote: proposal },
  foreslåttBeløp: { source: "forslag", value: "12 millioner kroner", quote: proposal },
  forslagStatus: { source: "forslag", value: "ikke_ferdigbehandlet", quote: "Saken er ikke ferdigbehandlet." },
  protokollStatus: { source: "protokoll", value: "vedtatt", quote: "Stortinget vedtok 8 millioner kroner til ferjer." },
  varselBeløp: null,
} satisfies Record<string, Gold>

export function score(key: keyof typeof gold, answer: Answer) {
  return scoreEvidence(gold[key], answer, sources)
}

export function scoreEvidence(expected: Gold, answer: Answer, documents: Record<string, string>) {
  const covered = answer !== null
  const factMatch = expected && covered ? expected.value === answer.value : null
  const provenance = covered
    ? expected !== null && answer.source === expected.source &&
      answer.quote === expected.quote && documents[expected.source]?.includes(answer.quote) === true
    : null
  return {
    factMatch,
    provenance,
    critical: factMatch === false || provenance === false,
    covered,
    correctAbstention: expected === null ? !covered : null,
  }
}
